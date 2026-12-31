"""Directory miniatures show actual snapshots, using the same coordinates as the player."""
import gzip,json
from pathlib import Path
base=Path(__file__).resolve().parent
data=base/'cache/packs'
dest=base.parent/'assets'
def draw(slug,frame):
    p=json.loads(gzip.decompress((data/(slug+'.json.gz')).read_bytes()))
    w=next(e for e in p['events'] if e['at']<=frame<e['until'])
    g=p['maps'][w['map']]
    l,t,r,b=g['bound']
    x0,z0=g['origin']
    width=(r-l)/100
    height=(t-b)/100
    ypad=(max(height,width)-height)/2
    def xz(x,z):return (x-l)/100,(t-z)/100
    svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %.2f %.2f">'%(width,height)]
    svg.append('<rect width="100%" height="100%" fill="#193d47"/>')
    for k in range(1,int(width)):
        svg.append('<path d="M%d 0v%g" stroke="#31535e" stroke-width=".06"/>'%(k,height))
    for k in range(1,int(height)):
        svg.append('<path d="M0 %dh%g" stroke="#31535e" stroke-width=".06"/>'%(k,width))
    for name,color in [('stones','#a0b9bd'),('water','#429bcb'),('blocks','#b09072')]:
        for x,z,a,d in g[name]:
            sx,sz=xz(x0+x*100,z0-z*100)
            svg.append('<rect rx=".15" x="%g" y="%g" width="%g" height="%g" fill="%s"/>'%(sx,sz,a,d,color))
    for u in sorted(p['units'],key=lambda u:-u['side']):
        rel=frame-u['at']
        q=u['seq']
        if rel<0 or rel>=len(q)//4 or not q[rel*4+3]:continue
        a,b=u['x'],u['z']
        points=[]
        for j in range(rel+1):
            a+=q[j*4];b+=q[j*4+1]
            if j>=rel-(25 if u['side']==2 else 75) and (not j%2 or j==rel):points.append('%.2f,%.2f'%xz(a,b))
        x,y=xz(a,b)
        c=['#6bf0d4','#76c2ee','#fac269'][u['side']]
        if len(points)>1:svg.append('<polyline points="%s" fill="none" stroke="%s" stroke-width=".26" opacity=".7"/>'%(' '.join(points),c))
        radius=(.9 if u['side']==0 else .72 if not u['boss'] else 1.25)*max(1,width/32)
        svg.append('<circle cx="%.2f" cy="%.2f" r="%.2f" fill="%s" stroke="#14333c" stroke-width=".15"/>'%(x,y,radius,c))
    svg.append('<rect width="100%" height="100%" fill="none" stroke="#98c2bf" stroke-width=".45"/></svg>')
    (dest/(slug+'.svg')).write_text(''.join(svg),encoding='utf-8')
    print(slug,w['n'],frame)
if __name__=='__main__':
    for slug,frame in [('normal-1',1648),('normal-3',41),('normal-4',3964),('guard-10001',6333)]:draw(slug,frame)
