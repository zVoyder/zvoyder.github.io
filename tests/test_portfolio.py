import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'data/projects.json').read_text(encoding='utf-8'))

class PortfolioTests(unittest.TestCase):
    def test_home_selection_and_order(self):
        self.assertEqual([p['title'] for p in DATA if p['featured']], ['THE NEGATIVE EDGE', 'Golem Rumble', 'WeBot'])

    def test_unique_entries_and_complete_fields(self):
        ids = [p['id'] for p in DATA]
        self.assertEqual(len(ids), len(set(ids)))
        for p in DATA:
            self.assertTrue(p['title'] and p['description'])
            self.assertTrue(p.get('image') or p.get('screenshots') or p['id'] == 'project-hadal')
            self.assertIsInstance(p['links'], list)
            self.assertIsInstance(p['screenshots'], list)

    def test_self_and_hadal_only_in_catalogue(self):
        for ident in ('self', 'project-hadal'):
            p = next(x for x in DATA if x['id'] == ident)
            self.assertFalse(p['featured'])

    def test_selected_catalogue_excludes_removed_titles_and_keeps_counts(self):
        catalogue = [p for p in DATA if p['id'] != 'astart-pathfinding']
        titles = {p['title'] for p in catalogue}
        self.assertNotIn('Hover! 1995 Remake', titles)
        self.assertNotIn('Plants vs. Zombies Prototype', titles)
        self.assertIn('Ekylios', titles)
        self.assertNotIn('BasicRPG', titles)
        self.assertEqual(len(catalogue), 15)
        self.assertEqual(sum(p['id'] in {'vuedk', 'vudk'} for p in catalogue), 2)
        self.assertEqual(sum(p['id'] not in {'vuedk', 'vudk'} for p in catalogue), 13)

    def test_ekylios_has_verified_store_and_repository_links(self):
        project = next(x for x in DATA if x['id'] == 'ekylios')
        self.assertIn('https://zvoyder.itch.io/ekylios', project['links'])
        self.assertIn('https://github.com/zVoyder/BasicRPG', project['links'])
        self.assertEqual(len(project['screenshots']), 2)
        self.assertEqual(project['gameplay'], '')

    def test_templates_use_shared_data_and_responsive_interactions(self):
        js = (ROOT / 'assets/js/projects.js').read_text(encoding='utf-8-sig')
        css = (ROOT / 'assets/css/elements.css').read_text(encoding='utf-8-sig')
        for page, target in [('index.html', 'featured-projects'), ('works.html', 'all-projects')]:
            html = (ROOT / page).read_text(encoding='utf-8-sig')
            self.assertIn(target, html)
            self.assertIn('assets/js/projects.js', html)
        works = (ROOT / 'works.html').read_text(encoding='utf-8-sig')
        self.assertIn('id="technical-projects"', works)
        self.assertIn("fetch('data/projects.json')", js)
        self.assertIn('mouseenter', js)
        self.assertIn('touch-action', css) if 'touch-action' in css else self.assertIn('@media(max-width:600px)', css)
        self.assertIn('Escape', js)
        self.assertIn("p.id === 'astart-pathfinding'", js)

if __name__ == '__main__':
    unittest.main()
