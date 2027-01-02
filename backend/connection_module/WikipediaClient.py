import httpx
import asyncio
import json
import random
from urllib.parse import quote
from backend.misc_utils.datetime_utils import (get_current_utc_time, convert_continue_to_utc_iso, get_current_midnight, convert_to_utc_iso)
from backend.misc_utils.page_categories_utils import (page_category_intersection)
from bs4 import BeautifulSoup
import heapq

# NOTE: WikipediaClient is to be used when getting data. Use by 'with ... as ...'
class WikipediaClient(httpx.AsyncClient):
    API_URL = 'https://en.wikipedia.org/w/api.php'
    WIKI_URL = 'https://en.wikipedia.org/wiki'
    
    def __init__(self, *args, **kwargs):
        headers = {'User-Agent': 'CoolBot/0.0 (https://example.org/coolbot/; coolbot@example.org)'}
        
        custom_headers = kwargs.pop('headers', {})
        headers.update(custom_headers)
        
        kwargs.setdefault('follow_redirects', True)
        kwargs.setdefault('timeout', httpx.Timeout(10.0))
        
        super().__init__(headers=headers, *args, **kwargs)
    
    # General implementation of GET request. Handles retries and timeouts
    async def request_json(self, params: dict, retries = 5) -> dict:
        for attempt in range(retries + 1):
            try:
                response = await super().get(self.API_URL, params=params)
                response.raise_for_status()
                data = response.json()
                                
                if 'error' in data: raise Exception(f"Wikimedia API error: {data['error']}")
                
                return data

            except httpx.HTTPStatusError as exc:
                status = exc.response.status_code
                
                if status not in (429, 500, 502, 503, 504): raise
                if attempt == retries: raise
            
            delay = min(2**attempt, 30) + random.uniform(0, 0.5)
            print(f"API request failed; retrying in {delay} seconds")
            
            await asyncio.sleep(delay)
        
        raise Exception("Wikimedia API request failed")
            
    # Implementation of opensearch functionality
    # query_string -> search text
    # limit -> integer for amount of search suggestions
    # Returns a list of dicts for suggested pages: [(title, description, link), ...]
    async def search(self, query_string: str, limit = 10) -> list[tuple[str, str, str]] | None:
        params = {
            'action': 'opensearch',
            'namespace': '0',
            'search': query_string,
            'limit': limit,
            'profile': 'fuzzy',
            'format': 'json'
        }
        
        data = await self.request_json(params=params)
        titles, descs, links = data[1], data[2], data[3]
        result = [{'title': titles[i], 'desc': descs[i], 'url': links[i]} for i in range(len(titles))]            
        return result
    
    # Gathers article's metadata
    # title -> string for article title
    # Returns a dict with basic metadata of all pages found by given title.
    # For details on metadata, see get_info_example.txt
    async def get_info(self, title: str) -> dict:
        params = {
            'action': 'query',
            'titles': title,
            'prop': 'info',
            'inprop': 'url|protection|watched|watchlistlabels|watchers|visitingwatchers|notificationtimestamp',
            'format': 'json'
        }
        
        data = await self.request_json(params=params)
        
        return data['query']['pages'][next(iter(data['query']['pages']))]
    
    # Gathers article's revision history
    # title -> string for article title
    # start_timestamp, end_timestamp -> strings for date and time in ISO8601 to filter revisions
    # exmple: '2000-00-01T00:00:00Z'
    # Returns a list of dicts with data.
    # For details on data, see get_revisions_example.txt
    async def get_revisions(self, title: str, start_timestamp = '2000-01-01T00:00:00Z', end_timestamp = 'now') -> list[dict]:
        params = {
            'action': 'query',
            'titles': title,
            'prop': 'revisions',
            'rvprop': 'ids|flags|timestamp|user|userid|size|comment|content|tags|sha1',
            'rvdir': 'newer',
            'rvstart': start_timestamp,
            'rvend': end_timestamp,
            'rvlimit': '50',
            'format': 'json',
        }
        
        result = []
        
        while True:
            data = await self.request_json(params=params)
            
            revision_data = data['query']['pages'][next(iter(data['query']['pages']))]['revisions']
            result.extend(revision_data)
                
            if 'continue' not in data: break
                
            continue_stamp = str(data['continue']['rvcontinue']).split('|')[0]
            params['rvstart'] = convert_continue_to_utc_iso(continue_stamp)                    
        
        final = list({json.dumps(d, sort_keys=True) for d in result})
        final = [json.loads(d) for d in final]
        
        return final
    
    # Gathers all links towards wikipedia articles inside a particular article
    # title -> string for article title
    # Returns a list of dicts for outgoing links: [{'ns', 'title'}, ...]
    async def get_internal_links(self, title: str) -> list[tuple[str, str]]:
        params = {
            'action': 'query',
            'titles': title,
            'prop': 'links',
            'plnamespace': '0',
            'pllimit': '500',
            'format': 'json'
        }
        
        result = []
        
        while True:
            data = await self.request_json(params=params)
            
            link_data = data['query']['pages'][next(iter(data['query']['pages']))]['links']
            
            for i in link_data:
                result.append({
                    'title': i['title'],
                    'url': f"{self.WIKI_URL}/{quote(i['title'].replace(' ', '_'))}"
                })
                            
            if 'continue' not in data: break

            params['plcontinue'] = data['continue']['plcontinue']

        return result
    
    # Gathers user's known languages
    # user -> string for user identifier
    # posssible identifiers: user, by any of username, IP, Temporary user, IP range, interwiki name 
    # Returns a list of tuples for language and level of proficiency: [(English, Native), ...] 
    async def get_user_langs(self, user: str) -> list[tuple[str, str]]:
        params = {
            'action': 'query',
            'meta': 'babel',
            'babuser': user,
            'format': 'json'
        }
        
        data = await self.request_json(params=params)
        processed_data = self.__convert_lang(data['query']['babel'])
        processed_data = [{"lang": key, "prof": value} for key, value in processed_data]
        return processed_data
        
    def __convert_lang(self, langs):
        result = []
            
        with open('langs.json', 'r', encoding='utf-8') as f:
            langs_details = json.load(f)
            for i in list(langs.keys()):
                try:
                    result.append((langs_details['language_code'][i], langs_details['proficiency'][langs[i]]))
                except:
                    continue
                    
        return result
    
    # Returns a list of 10 most viewed pages based on last day's pageviews count
    async def get_top_pages(self, limit=100):
        if limit > 100: raise Exception("Top page limit cannot exceed 100")
        
        params = {
            'action': 'query',
            'list': 'mostviewed',
            'pvimlimit': '500',
            'format': 'json'
        }
        
        data = await self.request_json(params=params)
        result = [i for i in data['query']['mostviewed'] if i.get('ns') == 0]
        return result[:limit]
        
    # Finds a random wikipedia article
    # Returns a dict with article's title and url: (title, url)
    async def get_random_page(self) -> tuple[str, str]:
        params = {
            'action': 'query',
            'list': 'random',
            'rnnamespace': '0',
            'rnlimit': '1',
            'format': 'json'
        }
        
        data = await self.request_json(params=params)
        result_title = data['query']['random'][0]['title']
        result_url = (await self.get_info(result_title))['fullurl']
        return {'title': result_title, 'url': result_url}
        
    # NOTE: finish later, currently API call returns an empty list
    # NOTE: possible values for ucshow: !autopatrolled, !minor, !new, !patrolled, !top, autopatrolled, minor, new, patrolled, top
    async def get_user_edits(self, username: str, start_timestamp = '2000-00-01T00:00:00Z', end_timestamp = None, uciprange = None, ucshow = None, uctag = None):
        params = {
            'action': 'query',
            'list': 'usercontribs',
            'uclimit': '500',
            'ucstart': start_timestamp,
            'ucend': end_timestamp,
            'ucuser': username,
            'ucdir': 'newer',
            'ucnamespace': '0',
            'ucprop': 'ids|title|timestamp|comment|parsedcomment|size|sizediff|flags|tags',
            'format': 'json'
        }
        
        return None
    
    # Gathers information about a certain user.
    # user -> string for username
    # Returns a dict with various user data.
    # For details on data, see get_user_info_example.txt
    async def get_user_info(self, username: str) -> dict:
        params = {
            'action': 'query',
            'list': 'users',
            'ususers': username,
            'usprop': 'blockinfo|groups|groupmemberships|implicitgroups|rights|editcount|registration|emailable|gender|centralids',
            'format': 'json'
        }
            
        data = await self.request_json(params=params)
        return data['query']['users'][0]
    
    # Gathers a list of blocked users
    # bkcontinue -> continue value for prolonged queries; should not be assigned manualy
    # bkids -> string for list of user ids
    # bkusers -> string for list of usesrnames
    # Returns a tuple, where [0] element is a list of dictionaries with information on blocked user
    # and [1] element is a continue value (since the list is too large)
    # For details on data, see get_blocked_users_example.txt
    async def get_blocked_users(self, cycles=None, bkcontinue=None, bkids=None, bkusers=None, bkip=None, bkshow=None, start_time=None, end_time=None, direction="older"):
        bkstart, bkend = (end_time, start_time) if direction == "older" else (start_time, end_time)

        params = {
            'action': 'query',
            'list': 'blocks',
            'format': 'json',
            'bklimit': '500',
            'bkprop': 'id|user|userid|by|byid|timestamp|expiry|reason|parsedreason|range|flags|restrictions',
            'bkids': bkids,
            'bkusers': bkusers,
            'bkip': bkip,
            'bkshow': bkshow,
            'bkstart': bkstart,
            'bkend': bkend,
            'bkdir': direction,
        }
        params = {key: value for key, value in params.items() if value is not None}

                
        result = []
        counter = 0
        next_continue = None
                
        while True:
            if cycles is not None and counter >= cycles: break
            
            data = await self.request_json(params=params)
                    
            block_data = data['query']['blocks']
            result.extend(block_data)
                        
            if 'continue' not in data: 
                next_continue = None
                break
            
            next_continue = data['continue']['bkcontinue']
            params['bkcontinue'] = next_continue
            counter += 1
        
        return {"data": result, "bkcontinue": next_continue}
    
    # Gathers a list of all users
    # aufrom -> string of characters to start from
    # auto -> string of characters to end by
    # auprefix -> string of characters for user prefix
    # augroup -> string for user group
    # aurights -> string for list of user rights
    # auactiveusers -> bool to exclude inactive users (False to include, True to exclude)
    # Returns a list of dicts with data on users
    # For details on data, see get_users_list_example.txt
    async def get_users_list(self, cycles = None, aufrom = None, auto = None, auprefix = None, augroup = None, aurights = None, auactiveusers = False) -> list[dict]:
        params = {
            'action': 'query',
            'list': 'allusers',
            'format': 'json',
            'auprefix': auprefix,
            # 'augroup': augroup,
            # 'aurights': aurights,
            'auprop': 'blockinfo|groups|implicitgroups|rights|editcount|registration|centralids|tempexpired',
            'aulimit': '500',
            # 'aufrom': aufrom,
            # 'auto': auto
        }
        if auactiveusers: params['auactiveusers'] = '1'
        if augroup: params['augroup'] = augroup
        if aurights: params['aurights'] = aurights
        if aufrom: params['aufrom'] = aufrom
        if auto: params['auto'] = auto

        result = []
        
        counter = 0
        
        while True:
            if cycles is not None and counter >= cycles: break
            
            data = await self.request_json(params=params)
                                
            user_data = data['query']['allusers']
            result.extend(user_data)
            
            counter += 1
                                    
            if 'continue' not in data: break
                
            params['aufrom'] = data['continue']['aufrom']
        
        return result
    
    async def get_top_editors(self, limit: int = 10) -> list[dict]:
        params = {
            "action": "parse",
            "page": "Wikipedia:List of Wikipedians by number of edits",
            "prop": "text",
            "redirects": "1",
            "format": "json",
            "formatversion": "2",
        }

        data = await self.request_json(params)

        soup = BeautifulSoup(data["parse"]["text"], "html.parser")
        result = []

        for table in soup.select("table.wikitable"):
            rows = table.find_all("tr")
            if not rows: continue

            columns = [c.get_text(" ", strip=True).lower() for c in rows[0].find_all(["th", "td"])]
            user_col = next((i for i, c in enumerate(columns) if "user" in c), None)
            edits_col = next((i for i, c in enumerate(columns) if "edit" in c), None)
            if user_col is None or edits_col is None: continue

            for row in rows[1:]:
                cells = row.find_all(["th", "td"])
                if len(cells) <= max(user_col, edits_col): continue

                link = cells[user_col].find("a")
                name = (link or cells[user_col]).get_text(strip=True)
                edits = cells[edits_col].get_text(strip=True).replace(",", "")

                if not edits.isdecimal() or "placeholder" in name.lower(): continue

                result.append({"username": name, "editcount": int(edits)})
                if len(result) >= limit: return result

        return result
    
    # Gets information on views of a page
    # title -> string for article title
    # pvipdays -> integer for amount of counted days (between 1 and 60)
    # Returns a dict with page view data
    # For details on data, see get_page_views_example.txt 
    async def get_page_views(self, title: str, pvipdays = 30) -> dict:
        if not 1 <= pvipdays <= 60:
            raise Exception("Number of days must be between 1 and 60")
        
        params = {
            'action': 'query',
            'prop': 'pageviews',
            'titles': title,
            'pvipdays': pvipdays,
            'format': 'json'
        }
        
        data = await self.request_json(params=params)
        
        return data['query']['pages'][next(iter(data['query']['pages']))]
    
    # Gathers article's deleted revision history
    # Accepts a string of text as a title of an article.
    # Optional parameters for date and time (ISO8601) for filtering revisions by time.
    # Returns a list of dicts with data.
    # For details on data, see get_deleted_revisions_example.txt
    # TODO: Look up info on deleted revisions and how to view them (typical error: permision denied)
    async def get_deleted_revisions(self, title: str, start_timestamp = '2000-00-01T00:00:00Z') -> list[dict]:
        params = {
            'action': 'query',
            'titles': title,
            'prop': 'deletedrevisions',
            'drvprop': 'ids|flags|timestamp|user|userid|size|comment|content|tags',
            'drvdir': 'newer',
            'drvstart': start_timestamp,
            'drvlimit': '50',
            'format': 'json'
        }
    
        result = []
    
        while True:
            data = await self.request_json(params=params)
    
            revision_data = data['query']['pages'][next(iter(data['query']['pages']))]['revisions']
            result.extend(revision_data)
    
            if 'continue' not in data: break
                
            continue_stamp = str(data['continue']['rvcontinue']).split('|')[0]
            params['rvstart'] = convert_continue_to_utc_iso(continue_stamp)
    
        unique = {}

        for revision in result:
            unique[revision["revid"]] = revision

        final = list(unique.values())
    
        return final
    
    # Get a list of contributors to an article
    # title -> string for article title
    # Returns a dict where 'user_contribs' value is a list of dicts {'userid': ..., 'name': ...}
    # And 'anon_contribs' value is a number of anonymous contributors 
    async def get_page_contributors(self, title: str) -> tuple[list[dict], int]:
        params = {
            'action': 'query',
            'prop': 'contributors',
            'titles': title,
            'format': 'json',
            'pclimit': '500'
        }
        
        result = []
        anoncontributors_counter = 0
        
        while True:
            data = await self.request_json(params=params)
        
            user_data = data['query']['pages'][next(iter(data['query']['pages']))]
            result.extend(user_data['contributors'])
        
            if 'continue' not in data: break
                
            params['pccontinue'] = data['continue']['pccontinue']

        anoncontributors_counter += user_data.get('anoncontributors', 0)
        
        return {'user_contribs': result, 'anon_contribs': anoncontributors_counter}
    
    # gathers a list of most recent global changes
    # start_timestamp, end_timestamp -> strings for date and time in ISO8601 to filter revisions
    # exmple: '2000-00-01T00:00:00Z'; by default: start_timestamp -> current utc time, end_timestamp -> utc midnight of current day
    # rcshow (possible valuess) -> !anon, !autopatrolled, !bot, !minor, !patrolled, !redirect, anon, autopatrolled, bot, minor, patrolled, redirect, unpatrolled
    # rctype (possible values) -> categorize, edit, external, log, new
    async def get_recent_changes(self, limit = 10, start_timestamp = None, end_timestamp = None, rcuser = None, rcexcludeuser = None, rcshow = None, rctype = None):
        if start_timestamp is None: start_timestamp = get_current_utc_time()
        if end_timestamp is None: end_timestamp = convert_to_utc_iso(get_current_midnight())
        params = {
            'action': 'query',
            'list': 'recentchanges',
            'rclimit': '500',
            'format': 'json',
            'rcdir': 'older',
            'rcstart': start_timestamp,
            'rcend': end_timestamp,
            'rcnamespace': '0',
            'rcprop': 'user|userid|flags|timestamp|title|ids|sizes|sha1',
            'rcshow': rcshow,
            'rctype': rctype,
        }                
        if rcuser: params['rcuser'] = rcuser
        if rcexcludeuser: params['rcexcludeuser'] = rcexcludeuser
        
        result = []
        result_top = {}
        
        while True:
            data = await self.request_json(params=params)
            
            revisions_data = data['query']['recentchanges']
            for i in revisions_data: result_top[i['title']] = result_top.get(i['title'], 0) + 1
    
            result.extend(revisions_data)
            
            if 'continue' not in data: break
            
            continue_stamp = str(data['continue']['rccontinue']).split('|')[0]
            params['rcstart'] = convert_continue_to_utc_iso(continue_stamp)
            
        return {'data': result, 'top_edited': dict(heapq.nlargest(limit, result_top.items(), lambda x: x[1]))}
    
    async def get_page_categories(self, title, include_hidden=None):
        params = {
            'action': 'query',
            'prop': 'categories',
            'cllimit': '500',
            'titles': title,
            'format': 'json',
        }
        if not include_hidden: params['clshow'] = '!hidden'
        
        data = await self.request_json(params=params)
                
        return data['query']['pages'][next(iter(data['query']['pages']))]['categories']
    
    async def get_pages_by_category(self, category):
        params = {
            'action': 'query',
            'list': 'categorymembers',
            'cmprop': 'ids|title',
            'cmnamespace': '0',
            'cmlimit': '500',
            'format': 'json',
            'cmtitle': 'Category:'+category
        }
        
        result = []
        
        while True:
            data = await self.request_json(params=params)
        
            page_data = data['query']['categorymembers']
            result.extend(page_data)
        
            if 'continue' not in data: break
        
            params['cmcontinue'] = data['continue']['cmcontinue']
        
        return result
    
    async def get_pages_by_categories(self, categories):
        preprocessed_result = []
        
        for i in categories:
            preprocessed_result.append(await self.get_pages_by_category(i))
            
        return page_category_intersection(preprocessed_result)