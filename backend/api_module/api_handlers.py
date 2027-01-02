import datetime
import math
import numpy as np
import pandas as pd
from fastapi import HTTPException
from backend.connection_module.WikipediaClient import WikipediaClient
from backend.misc_utils.datetime_utils import (convert_to_utc_iso, convert_to_datetime)
from backend.analysis_module.article_revisions_analysis import (group_article_edits, top_article_editor_analysis, top_article_editor_by_time_analysis)
from backend.analysis_module.edit_size_analysis import (edit_size_change_analysis, edit_size_delta_analysis)
from backend.analysis_module.editor_analysis import (top_editor_analysis, unique_editor_analysis, top_editor_by_time_analysis)
from backend.analysis_module.text_change_analysis import (get_article_edits_diff, get_article_edits_diff_specific)
from backend.analysis_module.time_series_aggregation import (group_edits)

client = WikipediaClient()
async def close_client():
    await client.aclose()

def _serialize(obj):
    if obj is None or obj is pd.NaT or obj is pd.NA: return None
    if isinstance(obj, pd.DataFrame):
        if obj.empty: return []
        if not isinstance(obj.index, pd.RangeIndex) and (obj.index.name is not None or isinstance(obj.index, pd.MultiIndex)): obj = obj.reset_index()
        return _serialize(obj.to_dict(orient='records'))
    if isinstance(obj, pd.Series):
        if obj.empty: return []
        return _serialize(obj.reset_index(name=obj.name or 'value').to_dict(orient='records'))
    if isinstance(obj, dict): return {str(k): _serialize(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)): return [_serialize(v) for v in obj]
    if isinstance(obj, (datetime.datetime, datetime.date, pd.Timestamp)): return obj.isoformat()
    if isinstance(obj, np.bool_): return bool(obj)
    if isinstance(obj, np.integer): return int(obj)
    if isinstance(obj, (np.floating, float)):
        val = float(obj)
        return None if (math.isnan(val) or math.isinf(val)) else val
    return obj

def _without_none(**kwargs):
    return {k: v for k, v in kwargs.items() if v is not None}

def _parse_datetime(value, field_name):
    parsed = convert_to_datetime(value)
    if parsed is None: raise HTTPException(status_code=400, detail=f"Invalid {field_name} format; expected YYYY-MM-DDTHH:MM:SSZ")
    return parsed

def _parse_utc_iso(value, field_name):
    return convert_to_utc_iso(_parse_datetime(value, field_name))

async def _get_revisions(title, start_time=None, end_time=None):
    params = _without_none(
        title=title,
        start_timestamp = _parse_utc_iso(start_time, 'start_time') if start_time else None,
        end_timestamp = _parse_utc_iso(end_time, 'end_time') if end_time else None
    )
    return await client.get_revisions(**params)

async def _get_users_list(cycles = 1, aufrom = None, auto = None, auprefix = None, augroup = None, aurights = None, auactiveusers = False):    
    if cycles is not None and not 1 <= cycles <= 50: raise HTTPException(status_code=400, detail=f"Number of cycles ({cycles}) must be between 1 and 50")
    params = _without_none(
        cycles=cycles,
        aufrom=aufrom,
        auto=auto,
        auprefix=auprefix,
        augroup=augroup,
        aurights=aurights,
        auactiveusers=auactiveusers
    )

    return await client.get_users_list(**params)

async def _get_recent_changes(start_time=None, end_time=None, rcuser = None, rcexcludeuser = None, rcshow = None, rctype = None):
    params = _without_none(
        start_timestamp = _parse_utc_iso(start_time, 'start_time') if start_time else None,
        end_timestamp = _parse_utc_iso(end_time, 'end_time') if end_time else None,
        rcuser=rcuser,
        rcexcludeuser=rcexcludeuser,
        rcshow=rcshow,
        rctype=rctype
    )
    
    return await client.get_recent_changes(**params)

async def search_query_handler(search_string, limit=10):
    return _serialize(await client.search(search_string, int(limit)))

async def get_article_info_query_handler(title):
    return _serialize(await client.get_info(title))

async def get_article_revisions_query_handler(title, start_time=None, end_time=None):
    return _serialize(await _get_revisions(title, start_time, end_time))

async def get_article_links_query_handler(title):
    return _serialize(await client.get_internal_links(title))

async def get_user_language_query_handler(user):
    return _serialize(await client.get_user_langs(user))

async def get_top_pages_query_handler(limit=10):
    if limit is not None and not 1 <= limit <= 100: raise HTTPException(status_code=400, detail=f"Limit ({limit}) must be between 1 and 100")    
    params = _without_none(
        limit=int(limit)
    )
    return _serialize(await client.get_top_pages(**params))

async def get_random_page_query_handler():
    return _serialize(await client.get_random_page())

async def get_user_info_query_handler(username):
    return _serialize(await client.get_user_info(username))

async def get_blocked_users_query_handler(cycles = 1, bkcontinue = None, users = None, ip = None, show = None, start_time = None, end_time = None, direction = "older"):
    cycles = int(cycles) if cycles is not None else 1
    if not 1 <= cycles <= 50: raise HTTPException(status_code=400, detail=f"Number of cycles ({cycles}) must be between 1 and 50")
    
    params = _without_none(
        cycles=int(cycles),
        bkcontinue=bkcontinue,
        users=users,
        ip=ip,
        show=show,
        start_time=start_time,
        end_time=end_time,
        direction=direction
    )
    return _serialize(await client.get_blocked_users(**params))

async def get_users_list_query_handler(cycles = 1, aufrom = None, auto = None, auprefix = None, augroup = None, aurights = None, auactiveusers = False):
    return _serialize(await _get_users_list(cycles, aufrom, auto, auprefix, augroup, aurights, auactiveusers))

async def get_page_views_query_handler(title, pvipdays=30):
    pvipdays = int(pvipdays) if pvipdays is not None else 30
    if not 1 <= int(pvipdays) <= 60: raise HTTPException(status_code=400, detail=f"Number of days ({pvipdays}) must be between 1 and 60")
    
    params = _without_none(
        title=title,
        pvipdays=int(pvipdays)
    )
    return _serialize(await client.get_page_views(**params))

async def get_page_contributors_query_handler(title):
    return _serialize(await client.get_page_contributors(title))

async def get_recent_changes_query_handler(start_time=None, end_time=None, rcuser = None, rcexcludeuser = None, rcshow = None, rctype = None):
    return _serialize(await _get_recent_changes(start_time, end_time, rcuser, rcexcludeuser, rcshow, rctype))

async def get_page_categories_query_handler(title, include_hidden=None):
    params = _without_none(
        title=title,
        include_hidden=include_hidden
    )
    return _serialize(await client.get_page_categories(**params))

async def get_pages_by_categories_query_handler(categories):
    category_list = [c.strip() for c in categories.split('&') if c.strip()] if isinstance(categories, str) else list(categories)
    return _serialize(await client.get_pages_by_categories(category_list))

async def get_group_article_edits_query_handler(title, start_time=None, end_time=None, time_span = 'hour', mode = '', exclude = ''):
    raw_data = await _get_revisions(title, start_time, end_time)
    return _serialize(group_article_edits(raw_data, time_span, mode, exclude))

async def get_top_article_editor_by_time_analysis_query_handler(title, start_time=None, end_time=None, editor_number = 10, time_span = 'hour', target_datetime = '', exclude = ''):
    raw_data = await _get_revisions(title, start_time, end_time)    
    return _serialize(top_article_editor_by_time_analysis(raw_data, int(editor_number), time_span, target_datetime, exclude))

async def get_top_article_editor_analysis_query_handler(title, start_time=None, end_time=None, editor_number = 10, exclude_usertypes = ''):
    raw_data = await _get_revisions(title, start_time, end_time)
    return _serialize(top_article_editor_analysis(raw_data, int(editor_number), exclude_usertypes))

async def get_edit_size_change_analysis_query_handler(title, start_time=None, end_time=None, exclude_minor = False):
    raw_data = await _get_revisions(title, start_time, end_time)
    return _serialize(edit_size_change_analysis(raw_data, exclude_minor))

async def get_edit_size_delta_analysis_query_handler(title, start_time=None, end_time=None, time_span = 'hour', exclude=''):
    raw_data = await _get_revisions(title, start_time, end_time)
    return _serialize(edit_size_delta_analysis(raw_data, time_span, exclude))

async def get_top_editor_analysis_query_handler(limit = 10):
    return _serialize(await client.get_top_editors(limit=int(limit)))

async def get_unique_editor_analysis_query_handler(cycles = None, aufrom = None, auto = None, auprefix = None, augroup = None, aurights = None, auactiveusers = False, time_span = 'month', exclude_bot = False, start_date = '1999-01-01T00:00:00Z', end_date = '2999-01-01T00:00:00Z'):
    raw_data = await _get_users_list(cycles, aufrom, auto, auprefix, augroup, aurights, auactiveusers)
    parsed_start = _parse_datetime(start_date, 'start_date') if start_date else datetime.datetime(1999, 1, 1)
    parsed_end = _parse_datetime(end_date, 'end_date') if end_date else datetime.datetime(2999, 1, 1)
    return _serialize(unique_editor_analysis(raw_data, time_span, exclude_bot, parsed_start, parsed_end))

async def get_top_editor_by_time_analysis_query_handler(start_time = None, end_time = None, rcuser = None, rcexcludeuser = None, rcshow = None, rctype = None, editor_number = 10, time_span = 'hour', target_datetime = '', exclude = ''):
    raw_data = await _get_recent_changes(start_time, end_time, rcuser, rcexcludeuser, rcshow, rctype)
    return _serialize(top_editor_by_time_analysis(raw_data['data'], int(editor_number), time_span, target_datetime, exclude))

async def get_get_article_edits_diff_query_handler(title, start_time=None, end_time=None):
    raw_data = await _get_revisions(title, start_time, end_time)
    return _serialize(get_article_edits_diff(raw_data))

async def get_get_article_edits_diff_specific_query_handler(title, target_text, start_time=None, end_time=None, target_change = None, match_threshold = 'strict', change_match_threshold = None, case_sensitive = True):
    raw_data = await _get_revisions(title, start_time, end_time)
    return _serialize(get_article_edits_diff_specific(raw_data, target_text, target_change, match_threshold, change_match_threshold, case_sensitive))

async def get_group_edits_query_handler(start_time=None, end_time=None, rcuser = None, rcexcludeuser = None, rcshow = None, rctype = None, time_span = 'hour', mode = '', exclude = ''):
    raw_data = await _get_recent_changes(start_time, end_time, rcuser, rcexcludeuser, rcshow, rctype)
    return {"grouped": _serialize(group_edits(raw_data['data'], time_span, mode, exclude)), "top_edited": _serialize(raw_data['top_edited']) }