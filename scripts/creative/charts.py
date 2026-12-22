"""Data-driven vector graphics using the same offline ASS renderer as the UI presets."""
import math
from ui_templates import HEADER, stamp, label, color, rounded

def timeline(cfg):
    names=cfg["rows"]
    pages=cfg["pages"]
    if not isinstance(names,list) or not 2<=len(names)<=6 or not isinstance(pages,list) or not 1<=len(pages)<=8:
        raise ValueError("Provide 2–6 categories and 1–8 chart pages")
    if type(cfg["sample"]) is not bool or not 1<=cfg["seconds"]<=10:
        raise ValueError("Invalid source or duration")
    for row in names:
        if len(label(row["name"]))>12 or type(row["value"]) is not int or not 0<=row["value"]<=999999:
            raise ValueError("Invalid name or count")
        color(row['color'])
    if len(set(r['name'] for r in names))!=len(names):
        raise ValueError('Duplicate category')
    values=[row["value"] for row in names]
    total=sum(values)
    if not total:raise ValueError("Empty dataset")
    size=round(cfg["seconds"]*25)
    events=[]
    lines=[HEADER]
    white,muted,base='F4F7FF','A7B3C9','1A2131'
    def add(layer,x,y,c,flags,body):
        lines.append(f'Dialogue: {layer},{stamp(start)},{stamp(end)},UI,,0,0,0,,{{\\pos({round(x)},{round(y)})\\1c{color(c)}{flags}}}{body}\n')
    def word(x,y,text,height=30,c=white,align=5):
        add(6,x,y,c,f'\\an{align}\\fs{height}\\b1',label(str(text)))
    def rect(layer,x,y,w,h,c,r=12):
        if min(w,h)>=1:add(layer,x,y,c,r'\p1',rounded(round(w),round(h),r))
    def stroke(x,y,u,v,c):
        theta=math.atan2(v-y,u-x)
        a,b=3*math.sin(theta),-3*math.cos(theta)
        points=[(x+a,y+b),(u+a,v+b),(u-a,v-b),(x-a,y-b)]
        add(3,0,0,c,r'\p1','m '+' l '.join(f'{round(x)} {round(y)}' for x,y in points))
    def arc(low,high,c):
        if high<=low:return
        def vertex(t,r):
            angle=2*math.pi*t
            return str(round(360+r*math.sin(angle)))+' '+str(round(574-r*math.cos(angle)))
        steps=math.ceil(140*(high-low))
        ts=[low+(high-low)*j/steps for j in range(steps+1)]
        coords=[vertex(t,184) for t in ts]+[vertex(t,119) for t in reversed(ts)]
        add(4,0,0,c,r'\p1','m '+' l '.join(coords))
    titles=dict(bar='مقایسه',line='مقادیر به ترتیب',donut='سهم هر گروه',counter='مجموع')
    for page,kind in enumerate(pages):
        if kind not in titles:raise ValueError("Unknown chart")
        start,end=page*size,(page+1)*size
        events.append(dict(frame=start,kind=kind,target=page))
        rect(1,44,292,632,718,base,32)
        word(653,127,cfg['title'],48,white,6)
        word(654,220,titles[kind],28,muted,6)
        word(65,220,f'{page+1:02} / {len(pages):02}',24,muted,4)
        if cfg['sample']:word(360,1080,'دادهٔ آزمایشی',28,'FFCD83')
        if kind in ('bar','line'):
            for j in range(5):rect(2,89,405+j*108,542,2,'394054',0)
            for i,row in enumerate(names):
                x=90+(i+.5)*540/len(names)
                word(x,898,row['name'],min(23,round(138/len(row['name']))),muted)
        else:
            for i,row in enumerate(names):
                x=366 if i%2==0 else 76
                y=816+i//2*63
                rect(3,x+242,y-9,18,18,row['color'],9)
                word(x+225,y,row['name'],23,white,6)
                word(x,y,row['value'],23,muted,4)
        for f in range(size):
            start=page*size+f
            end=start+1
            q=1-(1-min(1,f/(size*.56)))**3
            if kind in ('bar','line'):
                previous=None
                for i,row in enumerate(names):
                    c=row['color']
                    x=90+(i+.5)*540/len(names)
                    y=837-q*420*row['value']/max(values)
                    if kind=='bar':
                        w=312/len(names)
                        rect(4,x-w/2,y,w,837-y,c)
                    else:
                        if previous:stroke(*previous,x,y,'8BE7ED')
                        rect(4,x-10,y-10,20,20,c,10)
                        previous=(x,y)
                    word(x,y-38,round(row['value']*q),24,c)
            else:
                if kind=='donut':
                    pos=0
                    for row in names:
                        high=pos+row['value']/total
                        arc(pos,min(q,high),row['color'])
                        pos=high
                word(360,553,round(total*q),55 if kind=='donut' else 110,names[0]['color'])
                word(360,633,cfg['unit'],30,muted)
    return ''.join(lines),events,len(pages)*size

