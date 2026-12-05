import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pandas as pd
import matplotlib.pyplot as plt
import numpy as np
from misc_utils.datetime_utils import (convert_to_datetime)
from user_type_detection import (is_temp, is_bot)
from revert_detection import RevertDetector

import json

# this function is used to process WikipediaClient.get_revisions() result
# Function for time-series aggregation of an array of a particular article edits
# raw_data -> array of dicts containing recent_changes data
# time_span -> string deciding a time span for aggregating changes. Default = 'hour'
# possible values: 'minute', 'hour', 'day', 'week', 'month', 'year'
# mode -> key for additional aggregation. Default = 'default'
# possible values: 'usertype', 'edit_type', 'revert'; can be combined with " | " pipe symbol
# exclude -> key and value for removing certain data from initial dataset
# keys and values are comgined with " = " symbol, key-value pairs are combined " & " symbol
# possible keys: 'username', 'usertype', 'edit_type', 'revert'
# possible values: for 'username' -> username, for 'usertype' -> 'bot' 'temp' 'anon' 'user', for 'edit_type' -> 'major' 'minor', for 'reverts' -> 'True'
# values can be combined with " | " pipe symbol
# returns a dict with: final DataFrame, total amount of entries, dict with totals for different categories, dict with averages for different categories
def group_article_edits(raw_data, time_span = 'hour', mode = '', exclude = ''):
    raw_data = sorted(raw_data, key=lambda x: convert_to_datetime(x['timestamp']))
    
    # processes the exclude filter string into a python dict
    filters = {}
    if exclude:
        for i in exclude.split('&'):
            if '=' not in i: continue
                
            key, value = i.split('=', 1)
            filters[key.strip()] = [v.strip() for v in value.split('|') if v.strip()]
    
    # helper function to exclude certain objects from the dataset
    def _exclude(obj, filters):
        if 'usertype' in filters:
            if obj['usertype'] in filters['usertype']: return False
                
        if 'edit_type' in filters:
            if obj['edit_type'] in filters['edit_type']: return False
                
        if 'user' in filters: 
            if obj['username'] in filters['username']: return False

        if 'revert' in filters:
            if obj.get('reverted_to', ''): return False
        
        return True
    
    data = []
    
    rd = RevertDetector()
    # transforms the api data into a standardised format, filters out entries, and populates the dataset
    for i in raw_data:
        # NOTE: certain data fields are commented until they are needed
        
        entry = {
            # 'text': i.get('*', ''),
            # 'comment': i.get('comment', ''),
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
            'usertype': ('temp' if i.get('temp', '') else 'bot' if is_bot(i.get('user', ''),) else 'anon' if i.get('anon', '') else 'user'),
            'revert': False
        }
        rd.mark_revert(entry)
        if _exclude(entry, filters): data.append(entry)
    
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'dataframe_averages': {},
            'dataframe_totals': {},
            'entry_amount': 0
        }
        
    # establishes the given time period and converts it to the standard Pandas DataFrame format 
    preprocessed_data['timestamp'] = pd.to_datetime(preprocessed_data['timestamp'])
    time_frequencies = {
        'minute': 'min',
        'hour': 'h',
        'day': 'D',
        'week': 'W-SUN',
        'month': 'M',
        'year': 'Y'
    }
    frequency = time_frequencies.get(time_span, 'h')
    periods = preprocessed_data['timestamp'].dt.to_period(frequency)
    preprocessed_data['time_group'] = periods.dt.start_time
    all_groups = pd.period_range(periods.min(), periods.max(), freq=frequency).to_timestamp()
    all_groups.name = 'time_group'
    
    # gathers aggregation modes if provided
    modes = [i.strip() for i in mode.split('|') if i.strip()] if mode else []
    
    # raises an exception if unhandled aggregation modes are provided
    for i in modes:
        if i not in ['usertype', 'edit_type', 'revert']:
            raise Exception(f"Invalid aggregation mode: {i}")
                                        
    averages, totals = {}, {}
    
    # gathers averages and totals for the entire data set
    # .reindex(all_groups, fill_value=0) part is responsible for creating "0" values, if there were no edits in a certain time frame fraction
    # i. e. if there were no edits at 10 AM, in the average gathering its amount of edits would be included as "0"
    # same for _period_means() helper func
    averages[f'{time_span}_average'] = preprocessed_data.groupby('time_group').size().reindex(all_groups, fill_value=0).mean()
    totals['total_amount'] = len(preprocessed_data)
    
    # helper function to generate a dict key for categorie averages and totals
    def _key(index):
        if not isinstance(index, tuple): index = (index,)
        return '_'.join(str(x) for x in index)
    
    # helper function to get a DataFrame used to gather averages by given categories per given time frame
    def _period_means(cols):
        counts = preprocessed_data.groupby(['time_group'] + cols).size().unstack(cols, fill_value=0)
        return counts.reindex(all_groups, fill_value=0).mean()
    
    # gathers averages and totals per aggregation modes per time frame
    # example: average bot edits per hour
    for i in modes:                
        for index, value in _period_means([i]).items():
            averages[f"average_{_key(index)}"] = value
        for index, value in preprocessed_data.groupby(i).size().items():
            totals[f"total_{_key(index)}"] = value
    
    # gathers averages and totals per combinations of aggregation modes per time frame
    # example: average bot minor edits per hour  
    if len(modes) > 1:                        
        for index, value in _period_means(modes).items():
            averages[f"average_{_key(index)}"] = value
        for index, value in preprocessed_data.groupby(modes).size().items():
            totals[f"totals_{_key(index)}"] = value
    
    return {
        'final_dataframe': preprocessed_data.groupby(['time_group'] + modes).agg(revid=('revid', 'count')),
        'dataframe_averages': averages,
        'dataframe_totals': totals,
        'entry_amount': len(preprocessed_data)
    }

# this function is used to process WikipediaClient.get_revisions() result
# Function for aggregating the most productive editors on a specific article based on the number of edits through the given timespan
# raw_data -> array of dicts containing user_info data
# editor_number -> integer for the number of returned editors. Default = 10
# time_span -> string deciding a time span for aggregating number of editors. Default = 'hour'
# target_datetime -> string for choosing a specific time span group. Example: '2026-11-19T01:00:00Z'
# TODO: change current try-except block to a full fallback, that would tie time_span and target_datetime together
# exclude -> key and value for removing certain data from initial dataset
# keys and values are comgined with " = " symbol, key-value pairs are combined " & " symbol
# possible keys: 'username', 'usertype', 'edit_type'
# possible values: for 'username' -> username, for 'usertype' -> 'bot' 'temp' 'user', for 'edit_type' -> 'major' 'minor'
# values can be combined with " | " pipe symbol
# returns a dict with: final DataFrame, total amount of entries, string showing chosen time span group
def top_article_editor_by_time_analysis(raw_data, editor_number = 10, time_span = 'hour', target_datetime = '', exclude = ''):
    # processes the exclude filter string into a python dict
    filters = {}
    if exclude:
        for i in exclude.split('&'):
            if '=' not in i: continue
    
            key, value = i.split('=', 1)
            filters[key.strip()] = [v.strip() for v in value.split('|') if v.strip()]
    
    # helper function to exclude certain objects from the dataset
    def _exclude(obj, filters):
        if 'usertype' in filters:
            if obj['usertype'] in filters['usertype']: return False
    
        if 'edit_type' in filters:
            if obj['edit_type'] in filters['edit_type']: return False
    
        if 'user' in filters: 
            if obj['username'] in filters['username']: return False
    
        return True
    
    data = []
    
    # transforms the api data into a standardised format, filters out entries, and populates the dataset
    for i in raw_data:        
        # NOTE: certain data fields are commented until they are needed
        
        entry = {
            # 'text': i.get('*', ''),
            # 'comment': i.get('comment', ''),
            # 'contentformat': i.get('contentformat', ''),
            # 'contentmodel': i.get('contentmodel', ''),
            # 'parentid': i.get('parentid', ''),
            # 'sha1': i.get('sha1', ''),
            'revid': i.get('revid', ''),
            # 'size': i.get('size', ''),
            'edit_type': ('minor' if 'minor' in i else 'major'),
            # 'tags': i.get('tags', ''),
            'timestamp': convert_to_datetime(i.get('timestamp', ''),),
            'user': i.get('user', ''),
            'userid': i.get('userid', ''),
            'usertype': ('temp' if i.get('temp', '') else 'bot' if is_bot(i.get('user', ''),) else 'anon' if i.get('anon', '') else 'user'),
            # 'revert': False
        }
        if _exclude(entry, filters): data.append(entry)
    
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0
        }
    
    # establishes the given time period and converts it to the standard Pandas DataFrame format 
    preprocessed_data['timestamp'] = pd.to_datetime(preprocessed_data['timestamp'])
    time_frequencies = {
        'minute': 'min',
        'hour': 'h',
        'day': 'D',
        'week': 'W-SUN',
        'month': 'M',
        'year': 'Y'
    }
    frequency = time_frequencies.get(time_span, 'h')
    periods = preprocessed_data['timestamp'].dt.to_period(frequency)
    preprocessed_data['time_group'] = periods.dt.start_time
    all_groups = pd.period_range(periods.min(), periods.max(), freq=frequency).to_timestamp()
    all_groups.name = 'time_group'
    
    # groups the amount of times an editor appears in the dataset with the given timegroup
    final_dataframe = preprocessed_data.groupby(['time_group', 'user']).size()
    
    # takes the first row of the final dataframe
    single_row = final_dataframe.loc[final_dataframe.index.get_level_values('time_group')[0]]
    # if there is a given target datetime, tries to take a specific row of the final dataframe
    try:
        if target_datetime != '':
            target_datetime = target_datetime.replace('T', ' ').replace('Z', ' ')
            single_row = final_dataframe.loc[target_datetime]
    except:
        print(f"Cannot locate given target datetime '{target_datetime}' for given timespan '{time_span}'")

    # transforms the row to a dataframe and sorts it
    single_row = single_row.to_frame(name='edits').reset_index()
    single_row = single_row.sort_values('edits', ascending=False)
    
    # 'final_dataframe' is a truncated single_row dataframe to a given number of rows
    return {
        'final_dataframe': single_row.iloc[:editor_number],
        'entry_amount': len(preprocessed_data),
        'target_datetime': target_datetime if target_datetime != '' else final_dataframe.index.get_level_values('time_group')[0]
    }

# this function is used to process WikipediaClient.get_revisions() result
# Function for aggregating the most productive editors for specific artile based on the number of edits through the whole time
# raw_data -> array of dicts containing user_info data
# editor_number -> integer for the number of returned editors. Default = 10
# exclude_usertypes -> string for excluding diferent user types
# possible values: 'user', 'temp', 'bot', 'anon'; can be combined with " | " pipe symbol
# returns a dict with: final DataFrame, total amount of entries, list of user_info entries without defined 'registration' field
def top_article_editor_analysis(raw_data, editor_number = 10, exclude_usertypes = ''):
    data = []
    
    exclude_usertypes = exclude_usertypes.split('|')

    # transforms the api data into a standardised format, filters out entries, and populates the dataset
    for i in raw_data:
        usertype = ('temp' if i.get('temp', '') else 'bot' if is_bot(i.get('user', ''),) else 'anon' if i.get('anon', '') else 'user')
        
        if usertype in exclude_usertypes: continue
    
        # NOTE: certain data fields are commented until they are needed
        
        entry = {
            # 'text': i.get('*', ''),
            # 'comment': i.get('comment', ''),
            # 'contentformat': i.get('contentformat', ''),
            # 'contentmodel': i.get('contentmodel', ''),
            # 'parentid': i.get('parentid', ''),
            # 'sha1': i.get('sha1', ''),
            # 'revid': i.get('revid', ''),
            # 'size': i.get('size', ''),
            # 'edit_type': ('minor' if 'minor' in i else 'major'),
            # 'tags': i.get('tags', ''),
            # 'timestamp': convert_to_datetime(i.get('timestamp', ''),),
            'user': i.get('user', ''),
            'userid': i.get('userid', ''),
            'usertype': usertype,
            # 'revert': False
        }
        data.append(entry)
        
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0,
        }
                
    # 'final_dataframe' counts number of edits for each user, sorts by 'editcount' column and returns a given number of rows
    return {
        'final_dataframe': preprocessed_data.groupby(['user']).size().to_frame('editcount').sort_values('editcount', ascending=False).iloc[:editor_number],
        'entry_amount': len(preprocessed_data),
    }
        
with open('data.json', 'r', encoding='utf-8') as file:
    aaa = top_article_editor_analysis(json.load(file))
    # print(aaa['dataframe_averages'])
    print(aaa['final_dataframe'])
    print(aaa['entry_amount'])
    # show_plot(aaa['final_dataframe'])