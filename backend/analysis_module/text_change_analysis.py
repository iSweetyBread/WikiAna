import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import difflib as dl
import pandas as pd
import matplotlib.pyplot as plt
import numpy as np
from misc_utils.datetime_utils import (convert_to_datetime)
from user_type_detection import (is_temp, is_bot)
from revert_detection import RevertDetector

import json

# text1 = "'''Hampi''' was the historic capital of the [[Vijayanagara]] kingdom situated along the Tungabhadra river in the Southern part of [[India]] in the modern state of [[Karnataka]]. Most of the structures in this city were built in the 16th century AD. The whole city is in a ruined state due to the ravages of war.\r\n\r\nSome important structures in this city are \r\n* the Virupaksha, Krishna and Vittala temples, the final one having the famous stone chariot or ''ratha''. \r\n*Mahanavami dibba, a high platform with rich carvings used for festivities.\r\n*Kamal Mahal or the Lotus Palace for the queens.\r\n*Elephant stables\r\n*Ugra Narasimha, a monolithic statue\r\n*Pushkarani, a stepped well.\r\n\r\nHampi is a [[World Heritage Site]].\r\n\r\n==Virupaksha Temple==\r\n[[Image:Hampi1.JPG]]"
# text2 = "'''Hampi''' was the historic capital of the [[Vijayanagara]] kingdom situated along the Tungabhadra river in the Southern part of [[India]] in the modern state of [[Karnataka]]. Most of the structures in this city were built in the 16th century AD. The whole city is in a ruined state due to the ravages of war.\r\n\r\nSome important structures in this city are \r\n* the Virupaksha, Krishna and Vittala temples, the final one having the famous stone chariot or ''ratha''. \r\n*Mahanavami dibba, a high platform with rich carvings used for festivities.\r\n*Kamal Mahal or the Lotus Palace for the queens.\r\n*Elephant stables\r\n*Ugra Narasimha, a monolithic statue\r\n*Pushkarani, a stepped well.\r\n\r\nHampi is a [[World Heritage Site]].\r\n\r\n==Virupaksha Temple==\r\n[[Image:Hampi1.JPG]]\r\n\r\n==Krishna Temple==\r\n[[Image:Hampi2.JPG]]\r\n\r\n=="
# text3 = "'''Hampi''' was the historic capital of the [[Vijayanagara]] kingdom situated along the Tungabhadra river in the Southern part of [[India]] in the modern state of [[Karnataka]]. Most of the structures in this city were built in the 16th century AD. The whole city is in a ruined state due to the ravages of war.\r\n\r\nSome important structures in this city are \r\n* the Virupaksha, Krishna and Vittala temples, the final one having the famous stone chariot or ''ratha''. \r\n*Mahanavami dibba, a high platform with rich carvings used for festivities.\r\n*Kamal Mahal or the Lotus Palace for the queens.\r\n*Elephant stables\r\n*Ugra Narasimha, a monolithic statue\r\n*Pushkarani, a stepped well.\r\n\r\nHampi is a [[World Heritage Site]].\r\n\r\n==Virupaksha Temple==\r\n[[Image:Hampi1.JPG]]\r\n\r\n==Krishna Temple==\r\n[[Image:Hampi2.JPG]]\r\n\r\n==Stone chariot in the Vittala temple==\r\n[[Image:Hampi8.JPG]]\r\n\r\n==Lotus Palace==\r\n[[Image:Hampi6.JPG]]\r\n\r\n==Elephant stables==\r\n[[Image:Hampi7.JPG]]\r\n\r\n==Ugra Narasimha==\r\n[[Image:Hampi3.JPG]]\r\n\r\n==Pushkarani== \r\n[[Image:Hampi5.JPG]]"

# print("=================================DIFF 1=================================")
# diff = dl.unified_diff(text1.splitlines(), text2.splitlines(), lineterm='')
# print('\n'.join(list(diff)))
# print("========================================================================")
# print("=================================DIFF 2=================================")
# diff1 = dl.unified_diff(text2.splitlines(), text3.splitlines(), lineterm='')
# print('\n'.join(list(diff1)))
# print("========================================================================")

def get_article_edits_diff(raw_data):
    raw_data = sorted(raw_data, key=lambda x: convert_to_datetime(x['timestamp']))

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
            'usertype': ('temp' if i.get('temp', '') else 'bot' if is_bot(i.get('user', ''),) else 'anon' if i.get('anon', '') else 'user'),
            'revert': False
        }
        rd.mark_revert(entry)
        
        data.append(entry)
        
    for i in range(len(data)):
        data[i]['diff'] = (dl.unified_diff(data[i-1]['text'], data[i]['text'], lineterm='') if i-1 >= 0 else dl.unified_diff('', data[i]['text'], lineterm=''))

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

with open('data.json', 'r', encoding='utf-8') as file:
    aaa = get_article_edits_diff(json.load(file))
    print(aaa['final_dataframe'])