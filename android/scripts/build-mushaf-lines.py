import json, sqlite3, glob, os, re, collections
c = sqlite3.connect('/tmp/qulmir/qpc-v1-15-lines.db')
def num(x):
    try: return int(x)
    except: return None
rows = collections.defaultdict(list)
for p,ln,lt,cen,fw,lw,sn in c.execute("select page_number,line_number,line_type,is_centered,first_word_id,last_word_id,surah_number from pages"):
    rows[num(p)].append((num(ln), lt, num(cen), num(fw), num(lw), num(sn)))
ours = {}
for f in glob.glob('data/mushaf/*.json'):
    n = int(os.path.basename(f).split('.')[0])
    d = json.load(open(f, encoding='utf-8'))
    ours[n] = [(ch['number'], v['number'], v.get('text','')) for ch in d.get('chapters', []) for v in ch.get('verses', [])]
def words(t):
    return [w for w in re.split(r'\s+', t.strip())
            if w and any('\u0621'<=ch<='\u064a' or '\u0660'<=ch<='\u0669' or '\u0671'<=ch<='\u06d3' for ch in w)]
# Our text splits these words where the print counts one; the units below are
# placement units, not text changes. unit i spans words groups[i-1][0]..[1].
GROUPS = {(37,130): [[1,2],[3,3],[4,4]]}
out = {'source':'QUL KFGQPC V1 layout (1405H print)',
       'note':'Line boundaries only, expressed as ranges into our own verse words. The text is ours and unchanged.',
       'groups': {f'{s}:{a}': g for (s,a), g in GROUPS.items()},
       'pages': {}}
bad=[]
for p in range(1,605):
    stream=[]
    for s,a,t in ours[p]:
        ws=words(t)
        g=GROUPS.get((s,a))
        units=len(g) if g else len(ws)
        for i in range(1,units+1): stream.append((s,a,i))
        stream.append((s,a,0))
    ay=[r for r in sorted(rows[p]) if r[1]=='ayah']
    counts=[(r[4]-r[3]+1) for r in ay if r[3] and r[4]]
    if sum(counts)!=len(stream):
        bad.append((p,sum(counts),len(stream))); continue
    ranges={}; i=0
    for r,cnt in zip(ay,counts):
        seg=[]
        for j in range(i,i+cnt):
            s,a,u=stream[j]
            if u==0: continue
            if seg and seg[-1][0]==s and seg[-1][1]==a and seg[-1][3]+1==u: seg[-1][3]=u
            else: seg.append([s,a,u,u])
        i+=cnt
        ranges[r[0]]=seg
    lines=[]
    for r in sorted(rows[p]):
        if r[1]=='ayah': lines.append({'n':r[0],'c':r[2],'t':'ayah','r':ranges[r[0]]})
        elif r[1]=='surah_name': lines.append({'n':r[0],'c':r[2],'t':'surah','s':r[5]})
        else: lines.append({'n':r[0],'c':r[2],'t':'basmala'})
    out['pages'][str(p)]=lines
json.dump(out, open('/tmp/lines3.json','w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
print("pages:", len(out['pages']), "failed:", bad, "bytes:", os.path.getsize('/tmp/lines3.json'))
print("451:", json.dumps(out['pages']['451'], ensure_ascii=False)[:300])
