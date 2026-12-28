from fastapi import FastAPI, HTTPException, Query
from backend.api_module.api_handlers import (close_client, search_query_handler, get_article_info_query_handler, get_article_revisions_query_handler, get_article_links_query_handler, get_user_language_query_handler, get_top_pages_query_handler, get_random_page_query_handler, get_user_info_query_handler, get_blocked_users_query_handler, get_users_list_query_handler, get_page_views_query_handler, get_page_contributors_query_handler, get_recent_changes_query_handler, get_page_categories_query_handler, get_pages_by_categories_query_handler, get_group_article_edits_query_handler, get_top_article_editor_by_time_analysis_query_handler, get_top_article_editor_analysis_query_handler, get_edit_size_change_analysis_query_handler, get_edit_size_delta_analysis_query_handler, get_top_editor_analysis_query_handler, get_unique_editor_analysis_query_handler, get_top_editor_by_time_analysis_query_handler, get_get_article_edits_diff_query_handler, get_get_article_edits_diff_specific_query_handler, get_group_edits_query_handler)
from contextlib import asynccontextmanager
from backend.api_module.api_handlers import client

_ALLOWED_TIME_SPANS = ['minute', 'hour', 'day', 'week', 'month', 'year']
_ALLOWED_MATCH_THRESHOLD = ['strict', 'low', 'medium', 'high']

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        yield
    finally:
        await close_client()

def init():
    app = FastAPI(lifespan=lifespan)
    
    # --done
    @app.get("/page_explorer/open_search/")
    async def open_search(search_query: str, limit: int = 10):
        return (await search_query_handler(search_string=search_query, limit=limit))
    
    @app.get("/page_explorer/top_pages/")
    async def top_pages(limit: int = 10):
        if not 1 <= limit <= 100: raise HTTPException(status_code=400, detail="Limit must be between 1 and 100")
        return (await get_top_pages_query_handler(limit=limit))
    
    # --done
    @app.get("/page_explorer/random_page/")
    async def random_page():
        return (await get_random_page_query_handler())
    
    @app.get("/page_explorer/by_categories/")
    async def pages_by_categories(categories: list[str] = Query(...)):
        return (await get_pages_by_categories_query_handler(categories=categories))
    
    # --done
    @app.get("/article/{title}/info/")
    async def article_info(title: str):
        return (await get_article_info_query_handler(title=title))
    
    # --done
    @app.get("/article/{title}/links/")
    async def article_links(title: str):
        return (await get_article_links_query_handler(title=title))
    
    @app.get("/article/{title}/revisions/")
    async def article_revisions(title: str, start_time: str | None = None, end_time: str | None = None):
        return (await get_article_revisions_query_handler(title=title, start_time=start_time, end_time=end_time))

    @app.get("/article/{title}/views/")
    async def page_views(title: str, pvipdays: int = 10):
        return (await get_page_views_query_handler(title=title, pvipdays=pvipdays))
    
    # --done
    @app.get("/article/{title}/contributors/")
    async def page_contributors(title: str):
        return (await get_page_contributors_query_handler(title=title))
    
    @app.get("/article/{title}/categories/")
    async def page_categories(title: str, include_hidden: bool = False):
        return (await get_page_categories_query_handler(title=title, include_hidden=include_hidden))
    
    @app.get("/article/{title}/analysis/group/")
    async def group_article_edits(title: str, start_time: str | None = None, end_time: str | None = None, time_span: str = 'hour', mode: str = '', exclude: str = ''):
        if time_span not in _ALLOWED_TIME_SPANS: raise HTTPException(status_code=400, detail=f"Time span {time_span} is not allowed")
        return (await get_group_article_edits_query_handler(title=title, start_time=start_time, end_time=end_time, time_span=time_span, mode=mode, exclude=exclude))
    
    @app.get("/article/{title}/analysis/top_editors_by_time/")
    async def top_article_editor_by_time_analysis(title: str, start_time: str | None = None, end_time: str | None = None, editor_number: int = 10, time_span: str = 'hour', target_datetime: str = '', exclude: str = ''):
        if time_span not in _ALLOWED_TIME_SPANS: raise HTTPException(status_code=400, detail=f"Time span {time_span} is not allowed")
        if editor_number < 1: raise HTTPException(status_code=400, detail=f"Editor number ({editor_number}) must be at least 1")
        return (await get_top_article_editor_by_time_analysis_query_handler(title=title, start_time=start_time, end_time=end_time, editor_number=editor_number, time_span=time_span, target_datetime=target_datetime, exclude=exclude))
    
    @app.get("/article/{title}/analysis/top_editor/")
    async def top_article_editor(title: str, start_time: str | None = None, end_time: str | None = None, editor_number: int = 10, exclude_usertypes: str = ''):
        if editor_number < 1: raise HTTPException(status_code=400, detail=f"Editor number ({editor_number}) must be at least 1")
        return (await get_top_article_editor_analysis_query_handler(title, start_time=start_time, end_time=end_time, editor_number=editor_number, exclude_usertypes=exclude_usertypes))
    
    @app.get("/article/{title}/analysis/edit_size_change/")
    async def edit_size_change_analysis(title: str, start_time: str | None = None, end_time: str | None = None, exclude_minor: bool = False):
        return (await get_edit_size_change_analysis_query_handler(title=title, start_time=start_time, end_time=end_time, exclude_minor=exclude_minor))
    
    @app.get("/article/{title}/analysis/edit_size_delta/")
    async def edit_size_delta_analysis(title: str, start_time: str | None = None, end_time: str | None = None, time_span: str = 'hour', exclude: str = ''):
        if time_span not in _ALLOWED_TIME_SPANS: raise HTTPException(status_code=400, detail=f"Time span {time_span} is not allowed")
        return (await get_edit_size_delta_analysis_query_handler(title=title, start_time=start_time, end_time=end_time, time_span=time_span, exclude=exclude))
    
    @app.get("/article/{title}/analysis/article_edits_diff/")
    async def article_edits_diff(title: str, start_time: str | None = None, end_time: str | None = None):
        return (await get_get_article_edits_diff_query_handler(title=title, start_time=start_time, end_time=end_time))
    
    @app.get("/article/{title}/analysis/article_edits_diff_specific/")
    async def article_edits_diff_specific(title: str, target_text: str = Query(...), start_time: str | None = None, end_time: str | None = None, target_change: str | None = None, match_threshold: str = 'strict', change_match_threshold: str | None = None, case_sensitive: bool = True):
        if match_threshold not in _ALLOWED_MATCH_THRESHOLD: raise HTTPException(status_code=400, details=f"Threshold value {match_threshold} is not allowed")
        if change_match_threshold is not None and change_match_threshold not in _ALLOWED_MATCH_THRESHOLD: raise HTTPException(status_code=400, details=f"Threshold value {change_match_threshold} is not allowed")
        return (await get_get_article_edits_diff_specific_query_handler(title=title, target_text=target_text, start_time=start_time, end_time=end_time, target_change=target_change, match_threshold=match_threshold, change_match_threshold=change_match_threshold, case_sensitive=case_sensitive))
    
    @app.get("/user/{username}/languages/")
    async def user_language(username: str):
        return (await get_user_language_query_handler(user=username))
    
    @app.get("/user/{username}/info/")
    async def user_info(username: str):
        return (await get_user_info_query_handler(username=username))
    
    @app.get("/global/users/blocked/")
    async def blocked_users(cycles: int = 1, bkcontinue: str | None = None):
        return (await get_blocked_users_query_handler(cycles=cycles, bkcontinue=bkcontinue))
    
    @app.get("/global/users/all/")
    async def users_list(cycles: int = 1, aufrom: str | None = None, auto: str | None = None, auprefix: str | None = None, augroup: str | None = None, aurights: str | None = None, auactiveusers: bool = False): 
        return (await get_users_list_query_handler(cycles=cycles, aufrom=aufrom, auto=auto, auprefix=auprefix, augroup=augroup, aurights=aurights, auactiveusers=auactiveusers))
    
    @app.get("/global/users/top_editor/")
    async def top_editor_analysis(cycles: int | None = None, aufrom: str | None = None, auto: str | None = None, auprefix: str | None = None, augroup: str | None = None, aurights: str | None = None, auactiveusers: bool = False, editor_number: int = 10, exclude_bot: bool = False):
        if cycles is not None and not 1 <= cycles <= 50: raise HTTPException(status_code=400, detail=f"Number of cycles ({cycles}) must be between 1 and 50")
        if not 1 <= editor_number <= 100: raise HTTPException(status_code=400, detail=f"Number of counted editors ({editor_number}) must be between 1 and 100")
        return (await get_top_editor_analysis_query_handler(cycles=cycles, aufrom=aufrom, auto=auto, auprefix=auprefix, augroup=augroup, aurights=aurights, auactiveusers=auactiveusers, editor_number=editor_number, exclude_bot=exclude_bot))
    
    @app.get("/global/users/unique_editors/")
    async def unique_editor_analysis(cycles: int | None = None, aufrom: str | None = None, auto: str | None = None, auprefix: str | None = None, augroup: str | None = None, aurights: str | None = None, auactiveusers: bool = False, time_span: str = 'month', exclude_bot: bool = False, start_date: str | None = None, end_date: str | None = None):
        if cycles is not None and not 1 <= cycles <= 50: raise HTTPException(status_code=400, detail=f"Number of cycles ({cycles}) must be between 1 and 50")
        if time_span not in _ALLOWED_TIME_SPANS: raise HTTPException(status_code=400, details=f"Time span {time_span} is not allowed")
        return (await get_unique_editor_analysis_query_handler(cycles=cycles, aufrom=aufrom, auto=auto, auprefix=auprefix, augroup=augroup, aurights=aurights, auactiveusers=auactiveusers, time_span=time_span, exclude_bot=exclude_bot, start_date=start_date, end_date=end_date))
    
    @app.get("/global/users/top_editor_by_time/")
    async def top_editor_by_time_analysis(start_time: str | None = None, end_time: str | None = None, rcuser: str | None = None, rcexcludeuser: str | None = None, rcshow: str | None = None, rctype: str | None = None, editor_number: int = 10, time_span: str = 'hour', target_datetime: str = '', exclude: str = ''):
        if not 1 <= editor_number <= 100: raise HTTPException(status_code=400, detail=f"Number of counted editors ({editor_number}) must be between 1 and 100")
        if time_span not in _ALLOWED_TIME_SPANS: raise HTTPException(status_code=400, details=f"Time span {time_span} is not allowed")
        return (await get_top_editor_by_time_analysis_query_handler(start_time=start_time, end_time=end_time, rcuser=rcuser, rcexcludeuser=rcexcludeuser, rcshow=rcshow, rctype=rctype, editor_number=editor_number, time_span=time_span, target_datetime=target_datetime, exclude=exclude))
    
    @app.get("/global/edits/recent/")
    async def recent_changes(start_time: str | None = None, end_time: str | None = None, rcuser: str | None = None, rcexcludeuser: str | None = None, rcshow: str | None = None, rctype: str | None = None):
        return (await get_recent_changes_query_handler(start_time=start_time, end_time=end_time, rcuser=rcuser, rcexcludeuser=rcexcludeuser, rcshow=rcshow, rctype=rctype))
    
    @app.get("/global/edits/recent_group/")
    async def group_edits(start_time: str | None = None, end_time: str | None = None, rcuser: str | None = None, rcexcludeuser: str | None = None, rcshow: str | None = None, rctype: str | None = None, time_span: str = 'hour', mode: str = '', exclude: str = ''):
        if time_span not in _ALLOWED_TIME_SPANS: raise HTTPException(status_code=400, details=f"Time span {time_span} is not allowed")
        return (await get_group_edits_query_handler(start_time=start_time, end_time=end_time, rcuser=rcuser, rcexcludeuser=rcexcludeuser, rcshow=rcshow, rctype=rctype, time_span=time_span, mode=mode, exclude=exclude))
    
    return app