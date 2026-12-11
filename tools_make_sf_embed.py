# Rebuilds js/sf-embed.js from sf.js (run: python3 tools_make_sf_embed.py)
import base64
sf = open('sf.js', 'rb').read()
open('js/sf-embed.js', 'w').write('window.__SF_SRC="' + base64.b64encode(sf).decode() + '";\n')
print('wrote js/sf-embed.js')
