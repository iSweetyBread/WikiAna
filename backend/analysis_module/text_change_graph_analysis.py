from collections import defaultdict, Counter

# raw_data -> list of dicts of {
#   'article_info': return of WikipediaClient.get_info() -- (get_info_example.txt)
#   'article_categories': return of WikipediaClient.get_page_categories() -- (get_page_categories_example.txt)
#   'article_changes': return of text_change_analysis.get_article_edits_diff_specific()
# }
# core_data -> same as raw_data, but with only 1 element 
class ArticleGraph:
    def __init__(self, core_data, min_common_categories):
        self.min_common_categories = min_common_categories
        self.nodes = {}
        self.adjacency = {}
        self.category_index = defaultdict(set)
        core = self._make_node(core_data, 0)
        self._insert(core, {})
        self.layers = [[core.pageid]]
        
    def add_layer(self, raw_data):
        last_layer = set(self.layers[-1])
        added = []
        
        for i in raw_data:
            if i['article_info']['pageid'] in self.nodes: continue
            
            node = self._make_node(i, len(self.layers))
            
            shared = Counter()
            for category in node.categories:
                nodes_in_category = self.category_index.get(category, ())
                for other_node in nodes_in_category:
                    shared[other_node] += 1

            edges = {}
            for other_node, shared_count in shared.items():
                if shared_count >= self.min_common_categories:
                    edges[other_node] = shared_count
                    
            if last_layer.isdisjoint(edges): continue
            
            self._insert(node, edges)
            added.append(node.pageid)
            
        self.layers.append(added)
        return added
    
    def _create_nodes(self, item, layer):
        return ArticleGraphNode(item['article_info'], item['article_categories'], item['article_changes'], layer)
                
    def _insert(self, node, edges):
        self.nodes[node.pageid] = node
        self.adjacency[node.pageid] = dict(edges)
        for i, j in edges.items():
            self.adjacency[i][node.pageid] = j
        for i in node.categories:
            self.category_index[i].add(node.pageid)
        
    
# info_data -> get_info_example.txt
# category_data -> get_page_categories_example.txt
# changes_data -> return of text_change_analysis.get_article_edits_diff_specific()
class ArticleGraphNode:
    FIELDS = ('parentid', 'revid', 'timestamp', 'user', 'userid', 'revert', 'reverted_to', 'diff')
    
    def __init__(self, info_data, category_data, changes_data, layer):
        self.pageid = info_data['pageid']
        self.title = info_data.get('title', '')
        self.url = info_data.get('url', '')
        self.layer = layer
        self.categories = frozenset(i['title'] for i in category_data)
        self.changes = [{i: getattr(row, i) for i in self.FIELDS} for row in changes_data.itertuples(index=False) if row.diff]
        self.reverts_number = sum(bool(i['revert']) for i in self.changes)