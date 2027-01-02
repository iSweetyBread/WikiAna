import difflib as dl
import pandas as pd
from backend.misc_utils.datetime_utils import (convert_to_datetime)
from backend.analysis_module.user_type_detection import (is_bot, is_temp)
from backend.analysis_module.revert_detection import RevertDetector
from rapidfuzz import fuzz

# 'strict' -> strict equality
# 'low' -> minor typos or punctuation differences
# 'medium' -> moderately fuzzy
# 'high' -> very fuzzy equality; possible false positives
_FUZZY_MAP = {
    'strict': 1.0,
    'low': 0.9,
    'medium': 0.8,
    'high': 0.7
}

# helper function returning a list of changes between texts
# returns a list of dicts with:
# 'type' key -> possible values: 'insert', 'delete', 'replace'
# 'old', 'new' dicts with information on change:
#   'index' -> int index of the change
#   'length' -> int length of the change
#   'text' -> string for changed text
def _get_text_diff(old_text, new_text):
    matcher = dl.SequenceMatcher(None, old_text, new_text, autojunk=False)

    changes = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == 'equal': continue

        changes.append({
            'type': tag,
            'old': {
                'index': i1,
                'length': i2-i1,
                'text': old_text[i1:i2]
            },
            'new': {
                'index': j1,
                'length': j2-j1,
                'text': new_text[j1:j2]
            }
        })

    return changes

# threshold == 1.0 -> strict equality
# threshold <  1.0 -> match if similarity ratio >= threshold
def _texts_match(candidate, target, threshold=1.0, case_sensitive=True):
    if candidate is None and target is None: return candidate == target
    
    if not case_sensitive:
        candidate, target = candidate.lower(), target.lower()
    
    if threshold >= 1.0:
        return candidate == target
    
    return fuzz.ratio(candidate, target)/100.0 >= threshold

# get_revisions()
def get_article_edits_diff(raw_data):
    raw_data = sorted(raw_data, key=lambda x: x['timestamp'])

    data = []
    
    rd = RevertDetector()
    
    for i in raw_data:
        entry = {
            'text': i.get('*', ''),
            'comment': i.get('comment', ''),
            # 'contentformat': i.get('contentformat', ''),
            # 'contentmodel': i.get('contentmodel', ''),
            # 'parentid': i.get('parentid', ''),
            'sha1': i.get('sha1', ''),
            'revid': i.get('revid', ''),
            'size': i.get('size', ''),
            'edit_type': ('minor' if 'minor' in i else 'major'),
            # 'tags': i.get('tags', ''),
            'timestamp': convert_to_datetime(i.get('timestamp', ''),),
            # 'user': i.get('user', ''),
            # 'userid': i.get('userid', ''),
            'usertype': ('temp' if 'temp' in i or is_temp(i.get('user', '')) else 'bot' if is_bot(i.get('user', ''),) else 'anon' if 'anon' in i else 'user'),
            'revert': False
        }
        rd.mark_revert(entry)
        
        data.append(entry)
    
    for i in range(len(data)):
        data[i]['diff'] = _get_text_diff(data[i-1]['text'] if i > 0 else '', data[i]['text'])
        
    preprocessed_data = pd.DataFrame(data)
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0
        }
    
    return {
        'final_dataframe': preprocessed_data,
        'entry_amount': len(preprocessed_data)
    }

# get_revisions()
def get_article_edits_diff_specific(raw_data, target_text, target_change = None, match_threshold = 'strict', change_match_threshold = None, case_sensitive = True):
    if change_match_threshold is None: change_match_threshold = match_threshold
    
    raw_data = sorted(raw_data, key=lambda x: x['timestamp'])
    
    data = []
    
    rd = RevertDetector()
    
    for i in range(len(raw_data)):
        entry = {
            'text': raw_data[i].get('*', ''),
            'comment': raw_data[i].get('comment', ''),
            # 'contentformat': raw_data[i].get('contentformat', ''),
            # 'contentmodel': raw_data[i].get('contentmodel', ''),
            'parentid': raw_data[i].get('parentid', ''),
            'sha1': raw_data[i].get('sha1', ''),
            'revid': raw_data[i].get('revid', ''),
            'size': raw_data[i].get('size', ''),
            'edit_type': ('minor' if 'minor' in raw_data[i] else 'major'),
            # 'tags': raw_data[i].get('tags', ''),
            'timestamp': convert_to_datetime(raw_data[i].get('timestamp', ''),),
            'user': raw_data[i].get('user', ''),
            'userid': raw_data[i].get('userid', ''),
            'usertype': ('temp' if 'temp' in raw_data[i] or is_temp(raw_data[i].get('user', '')) else 'bot' if is_bot(raw_data[i].get('user', ''),) else 'anon' if 'anon' in raw_data[i] else 'user'),
            'revert': False
        }
        rd.mark_revert(entry)
                
        diffs = _get_text_diff(raw_data[i-1].get('*','') if i > 0 else '', entry['text'])
        
        # list of change dicts. Populated like this: if target_change is not set, list is populated with changes, that make the target_text different,
        # if target_change is set, then it is populated only with changes, that made target_text into target_change             
        entry['diff'] = [j for j in diffs if _texts_match(j['old']['text'], target_text, _FUZZY_MAP[match_threshold], case_sensitive) and (target_change is None or _texts_match(j['new']['text'], target_change, _FUZZY_MAP[change_match_threshold], case_sensitive))]
        data.append(entry)
        
    preprocessed_data = pd.DataFrame(data)
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0
        }
        
    return {
        'final_dataframe': preprocessed_data,
        'entry_amount': len(preprocessed_data)
    }