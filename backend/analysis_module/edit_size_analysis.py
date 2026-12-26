import pandas as pd
import numpy as np
from backend.misc_utils.datetime_utils import (convert_to_datetime)
from backend.analysis_module.user_type_detection import (is_temp, is_bot)
from backend.analysis_module.helpers import (_exclude, _process_filters, _process_timegroups)

# this function is used to process WikipediaClient.get_revisions() result
# Function for analysing the size changes of articles over time
# raw_data -> array of dicts containing revisions data
# exclude_minor -> bool value to skip minor edits
def edit_size_change_analysis(raw_data, exclude_minor = False):
    data = []
    
    # transforms the api data into a standardised format, filters out entries, and populates the dataset
    for i in raw_data:
        if exclude_minor and 'minor' in i: continue
        
        # NOTE: certain data fields are commented until they are needed
        entry = {
            # 'text': i.get('*', ''),
            # 'comment': i.get('comment', ''),
            # 'contentformat': i.get('contentformat', ''),
            # 'contentmodel': i.get('contentmodel', ''),
            # 'parentid': i.get('parentid', ''),
            # 'revid': i.get('revid', ''),
            'size': i.get('size', ''),
            'edit_type': ('minor' if 'minor' in i else 'major'),
            # 'tags': i.get('tags', ''),
            'timestamp': convert_to_datetime(i.get('timestamp', ''),),
            # 'user': i.get('user', ''),
            # 'userid': i.get('userid', ''),
        }
        data.append(entry)
        
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'entry_amount': 0
        }
        
    # returns a datafram with edit sizes and their corresponding dates + number of processed entries
    return {
        'final_dataframe': preprocessed_data[['timestamp', 'size']].drop_duplicates(),
        'entry_amount': len(preprocessed_data)
    }

# this function is used to process WikipediaClient.get_revisions() result
# Function for calculating relative and absolute deltas of article edits
# raw_data -> array of dicts containing revisions data
# time_span -> string deciding a time span for aggregating changes. Default = 'hour'
# possible values: 'minute', 'hour', 'day', 'week', 'month', 'year'
# exclude -> key and value for removing certain data from initial dataset
# keys and values are comgined with " = " symbol, key-value pairs are combined " & " symbol
# possible keys: 'edit_type'
def edit_size_delta_analysis(raw_data, time_span = 'hour', exclude=''):
    filters = _process_filters(exclude)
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
            'revid': i.get('revid', ''),
            'size': i.get('size', ''),
            'edit_type': ('minor' if 'minor' in i else 'major'),
            # 'tags': i.get('tags', ''),
            'timestamp': convert_to_datetime(i.get('timestamp', ''),),
            # 'user': i.get('user', ''),
            # 'userid': i.get('userid', ''),
            'usertype': ('temp' if is_temp(i.get('user', ''),) else 'bot' if is_bot(i.get('user', ''),) else 'user')
        }
        if _exclude(entry, filters): data.append(entry)
        
    data = sorted(data, key=lambda x: x['timestamp'])
            
    preprocessed_data = pd.DataFrame(data)
    # returns an empty final dict, if the dataset is empty
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'dataframe_averages': {},
            'entry_amount': 0
        }
    
    preprocessed_data['size'] = pd.to_numeric(preprocessed_data['size'], errors='coerce')
    
    preprocessed_data = preprocessed_data.drop_duplicates(subset=['revid'])
    preprocessed_data = preprocessed_data.sort_values('timestamp')
    
    # delta calculations
    preprocessed_data['rel_delta'] = preprocessed_data['size'].diff()
    preprocessed_data['abs_delta'] = preprocessed_data['rel_delta'].abs()
    
    preprocessed_data = preprocessed_data.dropna(subset=['rel_delta'])
    if preprocessed_data.empty:
        return {
            'final_dataframe': pd.DataFrame(),
            'dataframe_averages': {},
            'entry_amount': 0
        }
    
    all_groups = _process_timegroups(preprocessed_data, time_span)
    
    averages = {}
    _deltas = ['rel_delta', 'abs_delta']
    
    final_dataframe = preprocessed_data[['timestamp', 'time_group', 'usertype', 'revid'] + _deltas]
    
    # Precalculated aggregations for the loop below
    overall_avgs = final_dataframe[_deltas].mean()
    time_avgs = final_dataframe.groupby('time_group')[_deltas].mean().reindex(all_groups, fill_value=0).mean()
    user_timestamp_avgs = final_dataframe.groupby('usertype')[_deltas].mean()
    user_time_avgs = final_dataframe.groupby(['time_group', 'usertype'])[_deltas].mean().reindex(pd.MultiIndex.from_product([all_groups, final_dataframe['usertype'].unique()], names=['time_group', 'usertype']), fill_value=0).groupby(level='usertype').mean()    
    
    for delta in _deltas:
        # average relative and absolute delta for entire dataset
        averages[f'average_{delta}'] = overall_avgs[delta]
    
        # average relative and absolute delta per time period
        averages[f'average_{delta}_per_{time_span}'] = time_avgs[delta]
        
        # average relative and absolute delta per user type for entire dataset
        for usertype, value in user_timestamp_avgs[delta].items():
           averages[f'average_{usertype}_{delta}'] = np.float64(value)
    
        # average relative and absolute delta per user type per time period      
        for usertype, value in user_time_avgs[delta].items():
            averages[f'average_{usertype}_{delta}_per_{time_span}'] = np.float64(value)
            
    return {
        'final_dataframe': final_dataframe,
        'dataframe_averages': averages,
        'entry_amount': len(preprocessed_data)
    }