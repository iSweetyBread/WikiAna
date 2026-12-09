import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pandas as pd
import matplotlib.pyplot as plt
import numpy as np
from misc_utils.datetime_utils import (convert_to_datetime)
from helpers import (_exclude, _process_filters, _process_timegroups, _key, _period_means)

import json

# this function is used to process WikipediaClient.get_recent_changes() result
# Function for time-series aggregation of an array of article edits
# raw_data -> array of dicts containing recent_changes data
# time_span -> string deciding a time span for aggregating changes. Default = 'hour'
# possible values: 'minute', 'hour', 'day', 'week', 'month', 'year'
# mode -> key for additional aggregation. Default = 'default'
# possible values: 'usertype', 'edit_type'; can be combined with " | " pipe symbol
# exclude -> key and value for removing certain data from initial dataset
# keys and values are comgined with " = " symbol, key-value pairs are combined " & " symbol
# possible keys: 'username', 'usertype', 'edit_type'
# possible values: for 'username' -> username, for 'usertype' -> 'bot' 'temp' 'user', for 'edit_type' -> 'major' 'minor'
# values can be combined with " | " pipe symbol
# returns a dict with: final DataFrame, total amount of entries, dict with totals for different categories, dict with averages for different categories
def group_edits(raw_data, time_span = 'hour', mode = '', exclude = ''):
    filters = _process_filters(exclude)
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
            'dataframe_averages': {},
            'dataframe_totals': {},
            'entry_amount': 0
        }
    
    all_groups = _process_timegroups(preprocessed_data, time_span)

    # gathers aggregation modes if provided
    modes = [i.strip() for i in mode.split('|') if i.strip()] if mode else []
    
    # raises an exception if unhandled aggregation modes are provided
    for i in modes:
        if i not in ['usertype', 'edit_type']:
            raise Exception(f"Invalid aggregation mode: {i}")
                
    averages, totals = {}, {}
    
    # gathers averages and totals for the entire data set
    # .reindex(all_groups, fill_value=0) part is responsible for creating "0" values, if there were no edits in a certain time frame fraction
    # i. e. if there were no edits at 10 AM, in the average gathering its amount of edits would be included as "0"
    # same for _period_means() helper func
    averages[f'{time_span}_average'] = preprocessed_data.groupby('time_group').size().reindex(all_groups, fill_value=0).mean()
    totals['total_amount'] = len(preprocessed_data)
            
    # gathers averages and totals per aggregation modes per time frame
    # example: average bot edits per hour
    for i in modes:                
        for index, value in _period_means([i], preprocessed_data, all_groups).items():
            averages[f"average_{_key(index)}"] = value
        for index, value in preprocessed_data.groupby(i).size().items():
            totals[f"total_{_key(index)}"] = value
    
    # gathers averages and totals per combinations of aggregation modes per time frame
    # example: average bot minor edits per hour  
    if len(modes) > 1:                        
        for index, value in _period_means(modes, preprocessed_data, all_groups).items():
            averages[f"average_{_key(index)}"] = value
        for index, value in preprocessed_data.groupby(modes).size().items():
            totals[f"totals_{_key(index)}"] = value
            
    return {
        'final_dataframe': preprocessed_data.groupby(['time_group'] + modes).agg(revid=('revid', 'count')),
        'dataframe_averages': averages,
        'dataframe_totals': totals,
        'entry_amount': len(preprocessed_data)
    }
    
def show_plot(dataframe):
    ax = dataframe.plot(kind='bar', color='blue', title='Hourly edits')
    ax.set_xlabel('Hour')
    ax.set_ylabel('Hourly Edits')
    
    plt.show()

with open('data_debug/time_series_data.json', 'r', encoding='utf-8') as file:
    aaa = group_edits(json.load(file), mode='usertype|edit_type')
    print(aaa['dataframe_averages'])
    # show_plot(aaa['final_dataframe'])
    
    # show_plot(group_edits(json.load(file), mode='usertype')['final_dataframe'])