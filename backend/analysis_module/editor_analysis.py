import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pandas as pd
import matplotlib.pyplot as plt
import numpy as np
from misc_utils.datetime_utils import (convert_to_datetime)

import json

# this function is used to process WikipediaClient.get_users_list() result
# Function for aggregating the most productive editors based on the number of edits through the whole time
# raw_data -> array of dicts containing user_info data
# editor_number -> integer for the number of returned editors. Default = 10
# exclude_bot -> bool for excluding bot users. Default = False
# start_date, end_date -> strings to filter out users by registration date
# returns a dict with: final DataFrame, total amount of entries, list of user_info entries without defined 'registration' field
def top_editor_analysis(raw_data, editor_number = 10, exclude_bot = False, start_date = convert_to_datetime('1999-01-01T00:00:00Z'), end_date = convert_to_datetime('2999-01-01T00:00:00Z')):
    data = []
    unknown_registration = []
    
    # transforms the api data into a standardised format, filters out entries, and populates the dataset
    for i in raw_data:
        if exclude_bot and 'bot' in i.get('groups'): continue
        
        registration = convert_to_datetime(i.get('registration', ''))
        
        # Some entries don't have a defined 'registration field'. They are aggregated into a separate list for further processing (if needed)
        if registration is None: 
            unknown_registration.append(i)
            continue
        if start_date > registration > end_date: continue
        
        # NOTE: certain data fields are commented until they are needed
        entry = {
            'userid': i.get('userid', ''),
            'name': i.get('name', ''),
            # 'centralids': i.get('centralids', {}),
            # 'attachedlocal': i.get('centralids', {}),
            'editcount': i.get('editcount', ''),
            # 'recentactions': i.get('recentactions', ''),
            'registration': registration,
            # 'groups': i.get('groups', []),
            # 'implicitgroups': i.get('implicitgroups', []),
            # 'rights': i.get('rights', []),
            # 'tempexpired': i.get('tempexpired', '')
        }
        data.append(entry)
    
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0,
            'untracked_users': unknown_registration
        }
    
    # 'final_dataframe' is sorted by 'editcount' column and returns a given number of rows
    return {
        'final_dataframe': preprocessed_data.sort_values('editcount', ascending=False).iloc[:editor_number],
        'entry_amount': len(preprocessed_data),
        'untracked_users': unknown_registration
    }

# this function is used to process WikipediaClient.get_users_list() result
# Function for aggregating the amount of editors registered in a given time span
# raw_data -> array of dicts containing user_info data
# time_span -> string deciding a time span for aggregating number of editors. Default = 'month'
# exclude_bot -> bool for excluding bot users. Default = False
# start_date, end_date -> strings to filter out users by registration date
# returns a dict with: final DataFrame, total amount of entries, list of user_info entries without defined 'registration' field
def unique_editor_analysis(raw_data, time_span = 'month', exclude_bot = False, start_date = convert_to_datetime('1999-01-01T00:00:00Z'), end_date = convert_to_datetime('2999-01-01T00:00:00Z')):
    data = []
    unknown_registration = []
    
    # transforms the api data into a standardised format, filters out entries, and populates the dataset
    for i in raw_data:
        if exclude_bot and 'bot' in i.get('groups'): continue
    
        registration = convert_to_datetime(i.get('registration', ''))
    
        # Some entries don't have a defined 'registration field'. They are aggregated into a separate list for further processing (if needed)
        if registration is None: 
            unknown_registration.append(i)
            continue
        if start_date > registration > end_date: continue
    
        # NOTE: certain data fields are commented until they are needed
        entry = {
            'userid': i.get('userid', ''),
            'name': i.get('name', ''),
            # 'centralids': i.get('centralids', {}),
            # 'attachedlocal': i.get('centralids', {}),
            'editcount': i.get('editcount', ''),
            # 'recentactions': i.get('recentactions', ''),
            'registration': registration,
            # 'groups': i.get('groups', []),
            # 'implicitgroups': i.get('implicitgroups', []),
            # 'rights': i.get('rights', []),
            # 'tempexpired': i.get('tempexpired', '')
        }
        data.append(entry)
    
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0,
            'untracked_users': unknown_registration
        }
        
    # establishes the given time period and converts it to the standard Pandas DataFrame format 
    preprocessed_data['registration'] = pd.to_datetime(preprocessed_data['registration'])
    time_frequencies = {
        'minute': 'min',
        'hour': 'h',
        'day': 'D',
        'week': 'W-SUN',
        'month': 'M',
        'year': 'Y'
    }
    frequency = time_frequencies.get(time_span, 'h')
    periods = preprocessed_data['registration'].dt.to_period(frequency)
    preprocessed_data['time_group'] = periods.dt.start_time
    all_groups = pd.period_range(periods.min(), periods.max(), freq=frequency).to_timestamp()
    all_groups.name = 'time_group'
    
    # 'final_dataframe' is grouped by 'time_groupe' column, then aggregated the amount of unique entries within grouping
    return {
        'final_dataframe': preprocessed_data.groupby('time_group').size(),
        'entry_amount': len(preprocessed_data),
        'untracked_users': unknown_registration
    }

# this function is used to process WikipediaClient.get_recent_changes() result
# Function for aggregating the most productive editors based on the number of edits through the given timespan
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
def top_editor_by_time_analysis(raw_data, editor_number = 10, time_span = 'hour', target_datetime = '', exclude = ''):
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
        if i.get('type', '') == 'log': continue
        
        entry = {
            'revid': i.get('revid', ''),
            'user': i.get('user', ''),
            'userid': i.get('userid', ''),
            'timestamp': convert_to_datetime(i.get('timestamp', ''),),
            'usertype': ('temp' if 'temp' in i else 'bot' if 'bot' in i else 'user'),
            'edit_type': ('minor' if 'minor' in i else 'major')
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

with open('data_debug/time_series_data.json', 'r', encoding='utf-8') as file:
    aaa = top_editor_by_time_analysis(json.load(file), time_span='day', target_datetime='2026-11-19', exclude='usertype=bot')
    
    print(aaa['final_dataframe'])
    print(aaa['target_datetime'])

# with open('data_debug/users_list_data.json', 'r', encoding='utf-8') as file:
#     aaa = unique_editor_analysis(json.load(file), time_span='year', exclude_bot=True)
    
#     # show_plot(aaa['final_dataframe'])
#     # print(aaa['dataframe_averages'])
#     print(aaa['final_dataframe'])