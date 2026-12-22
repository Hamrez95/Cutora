import copy
import json
from pathlib import Path
import tempfile
import unittest
from catalog import verify, digest

class CatalogChecks(unittest.TestCase):
    def test_bad_pack(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            p=root/'file'
            p.write_bytes(b'local sample')
            entry=dict(id='demo',render='file',thumbnail='file',sha256=digest(p),thumbnailHash=digest(p))
            verify(root,dict(assets=[entry]))
            with self.assertRaisesRegex(ValueError,'Duplicate ID'):
                verify(root,dict(assets=[entry,entry]))
            with self.assertRaises(FileNotFoundError):
                verify(root,dict(assets=[dict(entry,thumbnail='missing')]))
            with self.assertRaisesRegex(ValueError,'Checksum'):
                verify(root,dict(assets=[dict(entry,sha256='bad')]))

if __name__=='__main__':
    unittest.main()
