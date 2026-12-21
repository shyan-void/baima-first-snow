"""在 Blender 中生成《白马·初雪》黑天鹅和岛上小屋，尺寸单位为米。
用法见 README。使用工厂空场景，保留可编辑的分组网格和顶点颜色。
"""
import bpy, struct, math, random, sys
from pathlib import Path
from math import pi, sin, cos, sqrt
from mathutils import Vector

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
target = Path(args[0]).resolve() if args else Path(__file__).resolve().parents[1]/'src'/'island.bin'
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(603)
pieces = []
def material(label):
    mat=bpy.data.materials.new(label)
    if bpy.app.version < (5,0,0):mat.use_nodes=True
    tree=mat.node_tree
    node=tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name='羽色'
    node.location=(-470,210)
    ps=tree.nodes.get('Principled BSDF')
    ps.inputs['Roughness'].default_value=.56
    tree.links.new(node.outputs[0],ps.inputs['Base Color'])
    return mat

def rgb(col):
    return tuple((col>>i)&255 for i in (16,8,0))

def pt(p,c):
    points.append((p[0],-p[2],p[1]))
    colors.append(rgb(c))
    return len(points)-1

def begin():
    global points,faces,colors
    points=[];faces=[];colors=[]

def save(label,offset=(0,0,0)):
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    mesh.calc_loop_triangles()
    obj=bpy.data.objects.new(label,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=(offset[0],-offset[2],offset[1])
    attr=mesh.color_attributes.new(name='羽色',type='BYTE_COLOR',domain='POINT')
    for item,co in zip(attr.data,colors):
        item.color_srgb=tuple(k/255 for k in co)+(1.,)
    mesh.materials.append(material(label+' · 手绘色'))
    for p in mesh.polygons:p.use_smooth=True
    pieces.append(obj)
    return obj

def loft(rows,sides,col):
    # X 轴从尾到头，截面的竖向与横向半径分开控制
    prev=None
    for i,(x,y,z,h,w) in enumerate(rows):
        c=col[i] if isinstance(col,list) else col
        ring=[pt((x,y+h*cos(j*2*pi/sides),z+w*sin(j*2*pi/sides)),c) for j in range(sides)]
        if prev:
            for j in range(sides):faces.append((prev[j-1],prev[j],ring[j],ring[j-1]))
        else:faces.append(tuple(reversed(ring)))
        prev=ring
    faces.append(tuple(ring))

def oval(center,size,c,seg=12,n=8):
    x,y,z=center;dx,dy,dz=size
    angles=[-.5*pi+.018+(pi-.036)*i/n for i in range(n+1)]
    loft([(x+dx*sin(a),y,z,dy*cos(a),dz*cos(a)) for a in angles],seg,c)

def path(controls,n):
    ps=[Vector(p) for p in controls]
    for k in range(n):
        t=k*(len(ps)-1)/(n-1);i=min(int(t),len(ps)-2);q=t-i
        a,b,c,d=ps[max(0,i-1)],ps[i],ps[i+1],ps[min(len(ps)-1,i+2)]
        yield b+.5*q*(c-a+q*(2*a-5*b+4*c-d+q*(3*(b-c)+d-a)))

begin()
profile=[(-.61,.17,.01,.008),(-.46,.134,.075,.105),(-.34,.105,.151,.18),
         (-.18,.091,.207,.227),(.035,.081,.227,.233),(.214,.095,.205,.206),
         (.324,.125,.162,.156),(.404,.143,.105,.105),(.444,.155,.016,.017)]
loft([(x,y,0,h,w) for x,y,h,w in path(profile,24)],24,0x222632)
# 肩胛、覆羽和上卷的飞羽分别建形
for side in [-1,1]:
    oval((-.079,.196,.128*side),(.373,.145,.119),0x282c37,16,11)
    for i in range(7):
        q=i/6
        x=-.575+q*.15;z=side*(.061+.131*q)
        loft([(x,.211-.080*q,z,.002,.003),(x+.051,.203-.077*q,z,.018,.026),
              (x+.195,.206-.041*q,z,.051,.047),(x+.34,.217,z,.037,.023)],7,
             0xc3cbd4 if i==4 else 0x1b202b)
    for row in range(3):
        for i in range(7):
            q=(i+.18*row)/6.6
            z=side*(.026+.2*q)
            start=-.506+row*.126+q*.074+rng.uniform(-.025,.03)
            yy=.32-.125*q**2+.012*row+rng.uniform(-.012,.012)
            lift=(.118-.039*row)*(.65+.35*cos(q*5+row))+.018
            c=rng.choice([0x292d38,0x303440,0x242937,0x363a44,0x252a34])
            loft([(start,yy+lift,z*.85,.002,.003),(start+.045,yy+lift*.42,z,.018,.024),
                  (start+.107,yy+.012,z,.025,.037),(start+.19,yy+.005,z,.031,.038),
                  (start+.246,yy-.038,z*.92,.016,.02)],8,
                 [0x464b57,c,c,c,0x242733])
    for i in range(9):
        x=-.316+i*.053;y=.166+.043*sin(i*.45)
        z=side*(.208+.029*sin(i*.35))
        loft([(x-.083,y-.038,z*.89,.001,.004),(x-.035,y,z,.035,.015),
              (x+.044,y+.009,z,.047,.019),(x+.095,y+.035,z*.92,.021,.008)],7,
             0x2b3039 if i%3 else 0x232731)
body=save('01 黑天鹅 · 覆羽与卷羽')

# 颈部保持逐圈拓扑，网页沿中线连续弯曲时不拉长颈部
begin()
curve=list(path([(.295,.159,.13),(.395,.255,.096),(.444,.352,.066),(.433,.455,.053),
                 (.372,.581,.046),(.348,.688,.044),(.377,.782,.044),(.449,.828,.048),
                 (.512,.819,.051)],33))
for i,(x,y,radius) in enumerate(curve):
    dx,dy,_=curve[min(i+1,32)]-curve[max(i-1,0)]
    le=math.hypot(dx,dy)
    for j in range(12):
        a=j*pi/6;t=radius*cos(a)/le
        k=pt((x-dy*t,y+dx*t,radius*.94*sin(a)),0x212631 if i<9 else 0x191e29)
        if i:
            b=i*12+(j+1)%12
            faces.append((k-12,b-12,b,k))
neck=save('02 黑天鹅 · 可动长颈')
begin()
oval((.016,.006,0),(.095,.071,.063),0x181d27,20,12)
oval((.058,-.014,0),(.064,.046,.057),0x171b24,14,8)
# 朱红喙，嘴缝和近尖端横向浅色条带
bill=[(.071,.015,.032,.047),(.098,.003,.033,.042),(.121,-.012,.025,.038),
      (.164,-.023,.017,.035),(.181,-.025,.015,.034),(.189,-.027,.015,.033),
      (.203,-.030,.014,.03),(.214,-.034,.012,.025),(.221,-.038,.006,.012)]
loft([(x,y,0,h,w) for x,y,h,w in bill],14,[0x932424,0xf24b39,0xdf2a22,0xdd3730,
      0xdf3930,0xfaf0dc,0xf7e8d8,0xdc3024,0x94221e])
loft([(.083,-.028,0,.009,.036),(.127,-.036,0,.013,.037),
      (.181,-.042,0,.007,.032),(.214,-.045,0,.002,.016)],10,0x982325)
for s in [-1,1]:
    oval((.059,.018,.052*s),(.015,.014,.0075),0x090e15)
    oval((.059,.018,.058*s),(.0101,.010,.006),0x9f4a24)
    oval((.06,.018,.062*s),(.0077,.0078,.004),0x09090f)
    oval((.064,.021,.066*s),(.0026,.0026,.0012),0xfff9ed,7,5)
    oval((.13,-.004,.035*s),(.010,.0037,.002),0x772621,9,5)
head=save('03 黑天鹅 · 红喙与眼睛',(.512,.819,0))
begin()
for s in [-1,1]:
    z=.114*s
    loft([(-.16,-.17,z,.028,.014),(-.125,-.18,z,.113,.022),(-.102,-.198,z,.11,.024),(-.076,-.17,z,.049,.016)],9,0x353943)
    loft([(-.15,-.274,z,.014,.026),(-.08,-.279,z,.021,.052),(.047,-.284,z,.008,.085),(.058,-.284,z,.003,.047)],10,0x454655)
legs=save('04 黑天鹅 · 蹼足')

begin()
def box(x,y,z,w,h,d,c,a=0):
    # 每个面独立保留平面法线
    v=[]
    for dx,dy,dz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                     (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
        u,t=dx*w/2,dy*h/2
        v.append((x+u*cos(a)-t*sin(a),y+t*cos(a)+u*sin(a),z+dz*d/2))
    for row in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(7,6,2,3),(4,7,3,0),(1,2,6,5)]:
        faces.append(tuple(pt(v[i],c) for i in row))

planks=[0x906045,0x805337,0x724935,0x956240,0x84553e,0x865334]
snow=0xe5edf7
trim=0x563a2e
for s in [-1,1]:
    for k in [-1,1]:
        box(1.156*s,-.047,.836*k,.16,.644,.17,trim)
        box(1.165*s,.78,.86*k,.105,1.22,.104,trim)
    box(1.16*s,.195,0,.13,.145,2.71,trim)
    box(1.12*s,-.1,-1.272,.137,.617,.161,trim)
    box(s*.444,-.169,-1.745,.149,.568,.16,trim)
    for i in range(12):
        box(s*1.19,.816,-.825+.15*i,.076,1.102,.147,rng.choice(planks))
    box(1.216*s,.404,0,.052,.114,1.802,trim)
    box(s*.534,.768,-.944,.103,1.027,.105,0x663f2e)
    for i in range(3):
        box(s*.461,-.094-.069*i,-1.46-i*.184,.104,.593,.184,trim)
        if s==1:box(0,.242-.069*i,-1.46-i*.184,1.12,.08,.195,rng.choice(planks))
        box(s*.467,.291-.069*i,-1.46-i*.184,.195,.021,.192,snow)
box(0,-.029,-.962,2.29,.493,.15,0x473429)
for i in range(17):
    x=(i-8)*.144
    box(x,.264,-.189,.142,.068,2.36,rng.choice(planks))
    box(x,.848,.887,.142,1.12,.055,0x432e2a)
    y=1.913-abs(x)*.47
    lo=1.163 if abs(x)<.521 else .291
    box(x,(y+lo)*.5,-.894,.142,y-lo,.07,rng.choice(planks))
    box(x,1.633-abs(x)*.234,.88,.142,.58-abs(x)*.468,.062,rng.choice(planks))
    if abs(x)>.57:
        box(x,.318,-1.133,.145,.043,.47,snow)
box(0,1.302,-.945,2.54,.107,.092,trim)
box(0,1.165,-.937,1.14,.08,.07,0x513328)
box(0,.74,-.14,1.72,.94,.032,0x231e21)
box(0,.301,-.546,1.22,.015,.756,0x3e2e27)
for s in [-1,1]:
    a=-s*math.atan(.47)
    box(s*.749,1.625,-.07,1.668,.121,2.453,0x483d39,a)
    box(s*.771,1.729,-.07,1.713,.122,2.538,snow,a)
    box(s*.754,1.615,-1.314,1.69,.117,.062,0x77472d,a)
    box(s*1.5,1.256,-.07,.073,.1,2.466,trim)
    for i in range(11):
        oval((s*1.521,1.367,-1.236+.237*i),(.061,.052+rng.uniform(0,.06),.174),snow,8,5)
    for i in range(5):
        box(s*.705,1.541,-1.16+.536*i,1.48,.099,.096,trim,a)
box(0,2.071,-.07,.114,.081,2.563,snow)
hut=save('05 湖心岛 · 木屋与雪顶',(0,0,2.68))
for face in hut.data.polygons:face.use_smooth=False

# 紧凑的离线格式，每个对象保留局部坐标、点颜色和三角形
with target.open('wb') as f:
    for obj in pieces:
        me=obj.data
        me.calc_loop_triangles()
        f.write(struct.pack('<II',len(me.vertices),len(me.loop_triangles)*3))
        for v,clr in zip(me.vertices,me.color_attributes['羽色'].data):
            x,z,y=v.co
            f.write(struct.pack('<hhhBBB',round(x*10000),round(y*10000),round(-z*10000),
                                *(round(c*255) for c in clr.color_srgb[:3])))
        for tri in me.loop_triangles:f.write(struct.pack('<HHH',*tri.vertices))

if len(args)>1:
    bpy.context.preferences.filepaths.save_version=0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                space.region_3d.view_rotation=Vector((1.2,-4.7,-1.29)).to_track_quat('-Z','Y')
                space.region_3d.view_location=(0,-1.41,.743)
                space.region_3d.view_distance=5.5
                space.clip_start=.005
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()),compress=True)
print('模型已导出',target.stat().st_size)
