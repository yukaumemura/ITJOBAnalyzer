"""Original muted 20-second recruiting motion graphic. Requires Pillow, Noto CJK JP and ffmpeg."""
from PIL import Image, ImageDraw, ImageFont
import math, subprocess, random, functools
W,H=1152,648
fps=24
@functools.lru_cache(None)
def font(size,bold):
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc',size,index=0)
bg=Image.new('RGB',(W,H))
d=ImageDraw.Draw(bg)
for x in range(W):
    u=x/W
    d.line((x,0,x,H),fill=(10+int(8*u),28+int(31*u),66+int(69*u)))
mint='#5BEEE1'
white='#FAFDFF'
blue='#74B9FF'
def label(x,y,s,size,color=white,bold=True):
    d.text((x,y),s,fill=color,font=font(size,bold),anchor='lt')
for i in range(3):
    d.rounded_rectangle((60+14*i,63-8*i,69+14*i,86),radius=2,fill=[blue,mint,white][i])
label(116,56,'三河テックパートナーズ',25)
label(897,62,'採用プロモ  ／  架空の企業',16,'#C6DFFA')
for i in range(9):
    d.line((534+i*88,434,910+i*88,624),fill='#244D91')
    d.line((534+i*88,624,1010+i*88,384),fill='#244D91')
scenes=[
('01    /    ABOUT US','地元のものづくりを、','ITで支える。','愛知を拠点に、工場と開発現場をつなぐ技術者チームです。'),
('02    /    YOUR WORK','止まらない工場を','つくる仕事。','ネットワーク監視から、障害の切り分け、運用の改善まで。'),
('03    /    GROWTH','一人で抱えず、','チームで育つ。','現場の先輩と手順を覚え、営業との面談で次の目標を決めます。'),
('04    /    JOIN US','好きな技術を、','次の仕事に。','インフラ・運用エンジニア募集。働き方は採用窓口へご相談ください。')]
def building(cx,cy,w,h,col,idx,t):
    b=w//2
    d.polygon([(cx-w,cy-b),(cx,cy),(cx,cy-h),(cx-w,cy-b-h)],fill=col)
    d.polygon([(cx+w,cy-b),(cx,cy),(cx,cy-h),(cx+w,cy-b-h)],fill='#2163ce')
    d.polygon([(cx,cy-h),(cx+w,cy-b-h),(cx,cy-2*b-h),(cx-w,cy-b-h)],fill='#bee2ff')
    for j in range(13,int(h)-1,22):
        for q in range(8,w-9,16):
            c=mint if (j*2+q+idx)%7<3 else '#a8d7ff'
            d.line((cx-q,cy-j-q/2,cx-q-9,cy-j-q/2-4.5),fill=c,width=5)
            d.line((cx+q,cy-j-q/2,cx+q+9,cy-j-q/2-4.5),fill='#579bfa',width=5)
proc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}','-framerate',str(fps),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','19','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart','public/assets/recruit-demo.mp4'],stdin=subprocess.PIPE)
for frame in range(fps*20):
    t=frame/fps
    n=int(t//5)
    k=t%5
    img=bg.copy()
    d=ImageDraw.Draw(img)
    def arrive(delay):
        return 1-(1-min(1,max(0,(k-delay)*1.5)))**4
    nodes=[]
    for i,(x,y,w,height) in enumerate([(853,402,75,200),(1001,430,63,156),(750,471,65,127),(895,531,77,112)]):
        h=int((height+[0,35,-40,12][(n+i)%4])*(0.70+0.3*arrive(i/12)))
        building(x,y,w,h,['#287fe7','#3e95ff','#227eea','#148ab2'][i],i,t)
        top=y-h-w
        nodes.append((x,top-33))
        d.line((x,top,x,top-33),fill=mint,width=2)
    for i,(x,y) in enumerate(nodes):
        x2,y2=nodes[(i+1)%4]
        d.line((x,y,x2,y2),fill=mint,width=2)
        u=(t*.54+i/4)%1
        cx,cy=x+(x2-x)*u,y+(y2-y)*u
        d.ellipse((cx-5,cy-5,cx+5,cy+5),fill=white)
    for i,(x,y) in enumerate(nodes):
        r=12+int(4*math.sin(t*4+i))
        d.ellipse((x-r,y-r,x+r,y+r),outline=mint,width=2)
        d.ellipse((x-6,y-6,x+6,y+6),fill=mint)
    title,a,b,note=scenes[n]
    label(60,164,title,19,mint)
    label(57,225+int(27*(1-arrive(0))),a,52)
    label(57,304+int(27*(1-arrive(.14))),b,58,mint)
    label(60,424,note,18,'#dbedff',False)
    for i in range(4):
        x=60+i*260
        d.rounded_rectangle((x,574,x+248,580),radius=3,fill='#385684')
        if i<=n:d.rounded_rectangle((x,574,x+int(248*(k/5 if i==n else 1)),580),radius=3,fill=mint)
    if frame==30:img.save('public/assets/recruit-demo.jpg',quality=94)
    proc.stdin.write(img.tobytes())
proc.stdin.close()
assert proc.wait()==0
