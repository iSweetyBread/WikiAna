import pandas as pd

# filter key mapping
# '[entry field]': '[passed filter parameter]'
_KEYS = {
    'usertype': 'usertype',
    'edit_type': 'edit_type',
    'user': 'username'
}

# time group mapping
# '[passed frequency key parameter]': 'pandas dataframe frequency format'
_TIME_FREQUENCIES = {
    'minute': 'min',
    'hour': 'h',
    'day': 'D',
    'week': 'W-SUN',
    'month': 'M',
    'year': 'Y'
}

# helper function to exclude certain objects from datasets based on passed filter parameters
def _exclude(obj, filters):    
    for key, value in _KEYS.items():
        if key in filters and obj[value] in filters[key]: return False
    if 'revert' in filters and obj.get('reverted_to', ''): return False
    
    return True

# processes the exclude filter string into a python dict
def _process_filters(exclude):
    filters = {}
    
    if not exclude: return filters
    
    for i in exclude.split('&'):
        if '=' not in i: continue
                    
        key, value = i.split('=', 1)
        key = key.strip()
        filters[key.strip()] = [v.strip() for v in value.split('|') if v.strip()]
    
    return filters

# establishes the given time period and converts it to the standard Pandas DataFrame format 
# function modifies the passed dataframe returns all_groups column header for further usage
def _process_timegroups(dataframe, time_span):
    dataframe['timestamp'] = pd.to_datetime(dataframe['timestamp'])
    frequency = _TIME_FREQUENCIES.get(time_span, 'h')
    periods = dataframe['timestamp'].dt.to_period(frequency)
    dataframe['time_group'] = periods.dt.start_time
    all_groups = pd.period_range(periods.min(), periods.max(), freq=frequency).to_timestamp()
    all_groups.name = 'time_group'
    
    return all_groups

# helper function to generate a dict key for categorie averages and totals
def _key(index):
    if not isinstance(index, tuple): index = (index,)
    return '_'.join(str(x) for x in index)

# helper function to get a DataFrame used to gather averages by given categories per given time frame
def _period_means(cols, dataframe, groups):
    counts = dataframe.groupby(['time_group'] + cols).size().unstack(cols, fill_value=0)
    return counts.reindex(groups, fill_value=0).mean()
