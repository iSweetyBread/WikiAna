import re

temp_pattern = re.compile(r"^~\d{4}(?:-\d{1,5})+$")

def is_bot(name: str) -> bool:
    return bool(re.search(r'(?<![a-z])bot(?=\s|$)|(?<=[a-z])bot(?=\s|$)', name, re.IGNORECASE))

def is_temp(name: str) -> bool:
    return bool(temp_pattern.fullmatch(name))