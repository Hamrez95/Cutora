from ui_templates import build
from pathlib import Path
import json
import unittest

class Templates(unittest.TestCase):
    def test_mask_and_steps(self):
        config=json.loads(Path(__file__).with_name('R03.json').read_text(encoding='utf-8-sig'))
        config.update(steps=['first','never-show','third'],privateRows=[1])
        script,events,frames=build(config)
        self.assertNotIn('never-show',script+str(events))
        self.assertEqual([e['frame'] for e in events],[0,50,100])
        self.assertEqual(frames,150)
        with self.assertRaises(ValueError):
            build(dict(config,title='{bad}'))

    def test_charts(self):
        from charts import timeline
        cfg=json.loads(Path(__file__).with_name('charts.json').read_text(encoding='utf-8-sig'))
        text,events,frames=timeline(cfg)
        self.assertEqual(frames,300)
        self.assertEqual([e['frame'] for e in events],[0,75,150,225])
        self.assertIn('دادهٔ آزمایشی',text)
        self.assertIn('}60',text)
        for bad in [dict(cfg,rows=[]),dict(cfg,pages=['unknown']),dict(cfg,sample=None),
                    dict(cfg,rows=[dict(row,value=0) for row in cfg['rows']])]:
            with self.assertRaises(ValueError):timeline(bad)

    def test_card_validation(self):
        config=json.loads(Path(__file__).with_name('R05.json').read_text(encoding='utf-8-sig'))
        with self.assertRaises(ValueError):
            build(dict(config,cards=[]))
        script,events,frames=build(config)
        self.assertEqual(frames,5*round(2.5*25))
        self.assertTrue(all(card in script for card in config['cards']))

if __name__=='__main__':unittest.main()
