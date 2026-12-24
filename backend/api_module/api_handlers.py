from backend.connection_module.WikipediaClient import WikipediaClient
from backend.misc_utils.datetime_utils import convert_from_str_to_utc_iso
import json

client = WikipediaClient()

def _to_json(data):
    return json.dumps(data, ensure_ascii=False)

def _without_none(**kwargs):
    return {k: v for k, v in kwargs.items() if v is not None}

async def search_query_handler(search_string, limit=10):
    return _to_json(await client.search(search_string, int(limit)))

async def get_article_info_query_handler(title):
    return _to_json(await client.get_info(title))

async def get_article_revisions_query_handler(title, start_time=None, end_time=None):
    params = _without_none(
        title=title,
        start_timestamp = convert_from_str_to_utc_iso(start_time) if start_time else None,
        end_timestamp = convert_from_str_to_utc_iso(end_time) if end_time else None
    )
    return _to_json(await client.get_revisions(**params))

async def get_article_links_query_handler(title):
    return _to_json(await client.get_internal_links(title))

async def get_user_language_query_handler(user):
    return _to_json(await client.get_user_langs(user))

async def get_top_pages_query_handler(limit=None):
    if limit > 100: raise Exception("Limit cannot be grater than 100")
    
    params = _without_none(
        limit=int(limit)
    )
    return _to_json(await client.get_top_pages(**params))

async def get_random_page_query_handler():
    return _to_json(await client.get_random_page())

async def get_random_page_info_query_handler():
    page_title = (await client.get_random_page())[0]
    return _to_json(await client.get_info(page_title))

async def get_user_info_query_handler(username):
    return _to_json(await client.get_user_info(username))

async def get_blocked_users_query_handler(cycles=2, bkcontinue=None):
    if int(cycles) > 50: raise Exception("Number of cycles cannot be grater than 50")
    
    params = _without_none(
        cycles=int(cycles),
        bkcontinue=bkcontinue
    )
    return _to_json(await client.get_blocked_users(**params))

async def get_users_list_query_handler(cycles = 2, aufrom = None, auto = None, auprefix = None, augroup = None, aurights = None, auactiveusers = False):
    if cycles > 50: raise Exception("Number of cycles cannot be grater than 50")
    
    params = _without_none(
        cycles=int(cycles),
        aufrom=aufrom,
        auto=auto,
        auprefix=auprefix,
        augroup=augroup,
        aurights=aurights,
        auactiveusers=eval(auactiveusers)
    )
    return _to_json(await client.get_users_list(**params))

async def get_page_views_query_handler(title, pvipdays=None):
    if not 1 <= int(pvipdays) <= 60: raise Exception("Number of days must be between 1 and 60")
    
    params = _without_none(
        title=title,
        pvipdays=int(pvipdays)
    )
    return _to_json(await client.get_page_views(**params))
    
async def get_page_contributors_query_handler(title):
    return _to_json(await client.get_page_contributors(title))

async def get_recent_changes_query_handler(start_time=None, end_time=None, rcuser = None, rcexcludeuser = None, rcshow = None, rctype = None):
    params = _without_none(
        start_timestamp = convert_from_str_to_utc_iso(start_time) if start_time else None,
        end_timestamp = convert_from_str_to_utc_iso(end_time) if end_time else None,
        rcuser=rcuser,
        rcexcludeuser=rcexcludeuser,
        rcshow=rcshow,
        rctype=rctype
    )
    return _to_json(await client.get_recent_changes(**params))

async def get_page_categories_query_handler(title, include_hidden=None):
    params = _without_none(
        title=title,
        include_hidden=eval(include_hidden)
    )
    return _to_json(await client.get_page_categories(**params))

async def get_pages_by_categories_query_handler(categories):
    return _to_json(await client.get_pages_by_categories(categories))

print(type(eval('False')))