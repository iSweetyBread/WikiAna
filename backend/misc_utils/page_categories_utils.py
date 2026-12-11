def page_category_intersection(raw_data: list[list[dict]]):
    if not raw_data: return []
    
    result = []
    for i in raw_data[0]:
        if all(i in j for j in raw_data[1:]): result.append(i)
        
    return result