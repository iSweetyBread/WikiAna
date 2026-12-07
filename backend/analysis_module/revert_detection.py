class RevertDetector():
    
    def __init__(self):
        self.sha1_revisions = {}
        pass
            
    def mark_revert(self, entry):
        revid = entry.get('revid', '')
        sha1 = entry.get('sha1', '')
        
        if revid == '' or sha1 == '': return
        
        if sha1 in self.sha1_revisions:
            entry['revert'] = True
            entry['reverted_to'] = self.sha1_revisions[sha1]
        
        self.sha1_revisions[sha1] = str(revid)