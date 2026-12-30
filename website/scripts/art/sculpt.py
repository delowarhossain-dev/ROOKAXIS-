"""Original turned chessmen and studio lighting. Run with bpy 4.3, Pillow, numpy < 2.
    python scripts/art/sculpt.py knight --size 1100 --samples 24 --export
No source models or online dependencies. Intermediate renders live in output/art.
"""
import argparse
from pathlib import Path
from math import pi, sin, cos, radians
import bpy
from mathutils import Vector, Matrix, Euler

parser = argparse.ArgumentParser()
parser.add_argument('piece', choices=['knight','king','rook','queen','bishop','pawn'])
parser.add_argument('--size', type=int, default=640)
parser.add_argument('--samples',type=int, default=6)
parser.add_argument('--angle',type=float,default=-18)
parser.add_argument('--tilt',type=float,default=15)
parser.add_argument('--pitch',type=float,default=2)
parser.add_argument('--export',action='store_true')
parser.add_argument('--gpu',action='store_true')
parser.add_argument('--mesh-only',action='store_true')
parser.add_argument('--sequence',nargs=2,type=int)
args = parser.parse_args()
base = Path(__file__).resolve().parents[2]
temp = base / 'output' / 'art'
temp.mkdir(parents=True,exist_ok=True)
dest = base / 'public' / 'studio'
dest.mkdir(parents=True,exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=args.samples
scene.cycles.max_bounces=5
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=5
if args.gpu:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='CUDA'
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type=='CUDA'
    scene.cycles.device='GPU'
scene.render.resolution_x=scene.render.resolution_y=args.size
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
world=bpy.data.worlds.new('Darkroom')
world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.046,.052,.057,1)
scene.world=world

def material(name,color,metal,rough,glow=0,texture=True):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    shader=nodes.get("Principled BSDF")
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Coat Weight'].default_value=.24
    shader.inputs['Coat Roughness'].default_value=.19
    if glow:
        shader.inputs['Emission Color'].default_value=(*color,1)
        shader.inputs['Emission Strength'].default_value=glow
    if texture:
        st=nodes.new("ShaderNodeTexCoord")
        noise=nodes.new("ShaderNodeTexNoise")
        links.new(st.outputs["Object"],noise.inputs["Vector"])
        noise.inputs["Scale"].default_value=218
        noise.inputs["Detail"].default_value=2
        grain=nodes.new("ShaderNodeBump")
        grain.inputs['Distance'].default_value=.0026
        grain.inputs['Strength'].default_value=.39
        links.new(noise.outputs['Fac'],grain.inputs['Height'])
        links.new(grain.outputs['Normal'],shader.inputs['Normal'])
    return m

steel=material("Graphite",(.064,.069,.075),.93,.287)
dark=material("Onyx",(.009,.012,.014),.71,.245)
chrome=material("Palladium",(.46,.49,.52),.96,.2)
edge=material("Edge",(.18,.2,.205),.88,.3)
rubber=material("Recess",(.004,.006,.007),.2,.56,texture=False)
lime=material("Citron",(.48,1,.008),.1,.22,.49,False)

def mesh(name,verts,faces,mat,smooth=True):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)
    for p in data.polygons: p.use_smooth=smooth
    return obj

def bevel(obj,width=.01,segments=3):
    b=obj.modifiers.new('Rolled edges','BEVEL')
    b.width=width
    b.segments=segments
    b.limit_method='ANGLE'
    b.angle_limit=radians(25)
    b.harden_normals=True
    normal=obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    normal.keep_sharp=True
    return obj

def subdiv(obj,n=2):
    mod=obj.modifiers.new('Surface polish','SUBSURF')
    mod.levels=mod.render_levels=n
    return obj

def bridge(count,rows):
    faces=[]
    for j in range(rows-1):
        for i in range(count):
            a=j*count+i
            b=j*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    return faces

def turn(name,profile,mat=steel,n=112,bevel_size=.004):
    v=[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for r,z in profile for i in range(n)]
    f=bridge(n,len(profile))
    f+=[tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))]
    o=mesh(name,v,f,mat)
    for p in o.data.polygons[-2:]: p.use_smooth=False
    if bevel_size: bevel(o,bevel_size,2)
    return o

def ring(r,z,h,mat,offset=.0):
    turn("Annulus",[(r-offset,z-h/2),(r,z-h*.28),(r,z+h*.28),(r-offset,z+h/2)],mat,112,min(h*.07,.002))

def ball(name,pos,r,mat,rot=0,n=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,location=pos)
    o=bpy.context.object
    o.name=name
    o.scale=r if isinstance(r,tuple) else (r,)*3
    o.rotation_euler.y=radians(rot)
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth=True
    return o

def box(pos,size,mat,w=.015):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    o=bpy.context.object
    o.scale=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    return bevel(o,w)

def path(name,points,mat,width,res=4):
    curve=bpy.data.curves.new(name,'CURVE')
    curve.dimensions='3D'
    curve.resolution_u=8
    curve.bevel_depth=width
    curve.bevel_resolution=res
    curve.use_fill_caps=True
    s=curve.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for bp,pt in zip(s.bezier_points,points):
        bp.co=pt[:3]
        bp.radius=pt[3] if len(pt)==4 else 1.
        bp.handle_left_type=bp.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,curve)
    scene.collection.objects.link(o)
    curve.materials.append(mat)
    return o

def foot():
    # Turned plinth with felt pad, a pair of narrow polished lips and a single inlaid band.
    turn('Felt',[(.795,0),(.844,.012),(.87,.045),(.87,.071)],rubber)
    turn('Foot',[(.83,.045),(.92,.045),(.949,.058),(.966,.084),(.967,.107),
        (.933,.116),(.923,.136),(.921,.208),(.884,.265),(.798,.302),(.662,.318)],dark)
    ring(.960,.128,.018,chrome,.006)
    turn('Skirt',[(.933,.145),(.964,.145),(.98,.161),(.979,.19),(.951,.235),(.912,.281),
        (.856,.314),(.807,.326),(.748,.343),(.705,.371),(.672,.413),(.667,.438)],steel)
    ring(.678,.407,.04,dark,.003)
    ring(.687,.429,.038,lime,.004)
    ring(.691,.455,.016,dark,.002)
    turn("Collar",[(.667,.462),(.716,.462),(.758,.476),(.785,.499),(.794,.524),
        (.784,.555),(.747,.579),(.67,.597),(.63,.6),(.555,.625)],steel)
    ring(.745,.575,.011,chrome,.004)
    turn("Cove",[(.635,.577),(.621,.614),(.61,.68),(.53,.71)],dark)

# Each section is defined by the throat and the back in the X-Z plane, then
# three transverse widths. The sections follow the arch up and around the poll.
def loft(name,rows,mat,level=2,offset=0):
    vertices=[]
    shape=[(0,0),(.016,.31),(.055,.58),(.129,.81),(.32,.98),(.52,1),(.73,.92),(.9,.69),(.982,.31),(1,0)]
    shape+=[(t,-w) for t,w in shape[-2:0:-1]]
    n=len(shape)
    for row in rows:
        x1,z1,x2,z2,w,*sides=row
        for t,y in shape:
            a,b=sides if sides else (1,1)
            scale=1+(a-1)*max(1-2*t,0)+(b-1)*max(2*t-1,0)
            vertices.append((x1+(x2-x1)*t,offset-w*y*scale,z1+(z2-z1)*t))
    f=bridge(n,len(rows))
    f+=[tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))]
    return subdiv(mesh(name,vertices,f,mat),level)

def horse():
    turn('Pedestal',[(.608,.6),(.625,.627),(.652,.656),(.647,.676),(.61,.7),(.5,.72)],edge)
    loft('Charger',[
        (-.55,.62,.50,.62,.501),
        (-.59,.657,.56,.657,.553),
        (-.65,.727,.62,.732,.593),
        (-.678,.806,.644,.84,.598),
        (-.67,.93,.67,.985,.58),
        (-.60,1.1,.69,1.19,.525),
        (-.431,1.31,.72,1.46,.456),
        (-.23,1.514,.712,1.71,.413),
        (-.123,1.719,.67,1.984,.39),
        (-.095,1.857,.576,2.245,.401),
        (-.115,1.95,.47,2.46,.441),
        (-.182,1.984,.218,2.702,.46),
        (-.28,1.96,.012,2.818,.446),
        (-.398,1.94,-.176,2.842,.409),
        (-.49,1.939,-.367,2.773,.374),
        (-.571,1.956,-.534,2.662,.321),
        (-.655,1.978,-.633,2.533,.267),
        (-.732,1.942,-.728,2.415,.224),
        (-.823,1.86,-.9,2.307,.215),
        (-.897,1.758,-1.029,2.214,.241),
        (-.945,1.726,-1.094,2.165,.249),
        (-1.005,1.73,-1.183,2.095,.23),
        (-1.087,1.764,-1.224,2.001,.195),
        (-1.125,1.809,-1.23,1.94,.138),
        (-1.149,1.844,-1.2,1.909,.089),
    ],steel)
    # Convex cheek, swept eyelid and a recessed ebony eye on each side.
    for s in (-1,1):
        loft('Ear',[
            (-.25,2.665,.114,2.669,.115),(-.251,2.764,.07,2.775,.123),
            (-.248,2.85,.054,2.905,.118),(-.29,3.023,-.076,3.036,.079),
            (-.322,3.157,-.277,3.166,.017),(-.328,3.18,-.324,3.18,.002)
        ],steel,2,s*.203)
        loft('Inner ear',[
            (-.214,2.804,-.03,2.851,.021),(-.22,2.846,-.045,2.89,.027),
            (-.274,3.04,-.149,3.063,.013),(-.309,3.129,-.30,3.126,.001)
        ],dark,2,s*.289)
        ball('Cheek',(-.259,s*.307,2.19),(.294,.156,.30),steel,22)
        path('Brow',[(-.694,s*.229,2.435,.06),(-.588,s*.314,2.503,.8),
                     (-.496,s*.353,2.552,1),(-.328,s*.401,2.619,.17)],edge,.041)
        ball('Socket',(-.531,s*.317,2.448),(.108,.047,.055),dark,-25)
        ball('Eye',(-.545,s*.348,2.449),(.054,.028,.038),lime,-18)
        path('Lower eyelid',[(-.627,s*.291,2.409,.1),(-.526,s*.345,2.399,1),
                              (-.431,s*.37,2.459,.05)],steel,.015)
        ball('Nostril',(-1.076,s*.211,2.015),(.072,.025,.039),dark,-52)
        path("Mouth",[(-1.191,s*.051,1.829,.12),(-1.141,s*.157,1.839,.8),
                     (-1.043,s*.231,1.86,1),(-.962,s*.245,1.893,.45),(-.914,s*.226,1.919,.01)],dark,.016)
        # Tapered incisions along the neck.
        path('Neck',[(-.508,s*.392,.80,.06),(-.263,s*.50,1.03,.75),
                     (.08,s*.421,1.417,1),(.252,s*.397,1.842,.62),(.189,s*.41,2.18,.015)],edge,.029)
    # Individual machined ridges of the mane.
    outline=[(-.09,2.786),(.083,2.804),(.32,2.677),(.535,2.453),(.701,2.154),(.794,1.786),(.816,1.476),(.797,1.046),(.674,.782)]
    def sample(t):
        f=min(.9999,max(0,t))*(len(outline)-1)
        i=int(f)
        return tuple(a+(b-a)*(f-i) for a,b in zip(outline[i],outline[i+1]))
    def blade(t,k):
        x,z=sample(t)
        dx,dz=sample(t+.002)
        xx,zz=sample(t-.002)
        d=Vector((dx-xx,dz-zz)).normalized()
        n=Vector((-d[1],d[0]))
        p=Vector((x,z))
        fade=max(0,1-max(0,t)**2.5)
        v0=p-.196*n-.06*d
        v1=p+n*(.099*fade)+d*(.114*fade)
        return (*v0,*v1,(.215-.098*t)*k)
    for i in range(19):
        t=i/19
        loft('Comb', [blade(t+d/19,w) for d,w in [(-.06,.69),(.091,1),(.496,1.055),(.889,1),(.995,.56)]],
             edge if i%2==0 else steel,2)
    # Swept forelock.
    for s in (-1,0,1):
        loft('Forelock',[
            (-.027,2.668,.065,2.851,.101),
            (-.162,2.763,-.208,2.938,.129),
            (-.417,2.706,-.449,2.854,.102),
            (-.55,2.628,-.58,2.754,.054),
            (-.612,2.576,-.63,2.624,.009),
        ],edge if s==0 else steel,2,s*.11)

def turret():
    turn("Tower",[(.58,.59),(.671,.622),(.683,.687),(.65,.745),(.575,.786),
        (.494,1.896),(.523,1.964),(.585,2.018),(.634,2.033),(.668,2.078),
        (.668,2.28),(.455,2.28),(.447,2.162)],steel)
    ring(.66,.733,.028,chrome,.01)
    ring(.561,1.99,.043,lime,.01)
    for i in range(6):
        v=[]
        for z in [2.271,2.61]:
            for k in range(13):
                a=i*pi/3+(k-6)*.11/2
                for r in [.455,.668]: v.append((r*cos(a),r*sin(a),z))
        f=[]
        for j in range(0,24,2):
            f.extend([(j,j+2,j+3,j+1),(j+26,j+27,j+29,j+28),(j,j+26,j+28,j+2),(j+1,j+3,j+29,j+27)])
        f.extend([(0,1,27,26),(24,50,51,25)])
        bevel(mesh('Battlement',v,f,steel),.021)

def standard(piece):
    turn("Column",[(.604,.6),(.60,.65),(.551,.7),(.503,.802),(.441,.95),(.38,1.142),
        (.338,1.32),(.312,1.505),(.31,1.673),(.34,1.831),(.395,1.943),(.47,1.992)],steel)
    ring(.455,1.963,.063,dark,.025)
    ring(.52,2.015,.07,chrome,.02)
    ring(.486,2.061,.056,dark,.01)
    ring(.571,2.123,.086,steel,.04)
    if piece=='king':
        turn('Crown',[(.365,2.13),(.343,2.19),(.361,2.275),(.425,2.4),(.52,2.54),
            (.574,2.673),(.572,2.73),(.535,2.77),(.426,2.815),(.274,2.864),(.169,2.92)],steel)
        ring(.566,2.736,.028,chrome,.006)
        ring(.188,2.915,.062,lime,.01)
        box((0,0,3.182),(.145,.15,.572),steel,.018)
        box((0,0,3.248),(.464,.144,.139),steel,.018)
    elif piece=='queen':
        turn('Diadem',[(.32,2.13),(.325,2.22),(.398,2.45),(.565,2.682),(.56,2.748),(.465,2.76),(.392,2.5)],steel)
        ring(.56,2.705,.028,chrome,.004)
        ball('Orb',(0,0,2.64),.38,edge)
        ball('Finial',(0,0,3.035),.115,lime)
        for i in range(9): ball('Pearl',(.514*sin(i*2*pi/9),.514*cos(i*2*pi/9),2.785),.077,chrome)
    elif piece=='bishop':
        turn('Mitre',[(.336,2.12),(.26,2.207),(.37,2.289),(.417,2.39),(.448,2.5),
            (.429,2.622),(.35,2.76),(.208,2.94),(.085,3.057)],steel)
        ball('Finial',(0,0,3.097),.105,chrome)
    else:
        ball('Ball',(0,0,2.512),.487,steel)

foot()
if args.piece=='knight': horse()
elif args.piece=='rook': turret()
else: standard(args.piece)

objects=list(scene.objects)
height={'knight':3.18,'king':3.47,'rook':2.61,'queen':3.15,'bishop':3.2,'pawn':3.0}[args.piece]

if args.export:
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.convert(target='MESH')
    objects=list(scene.objects)
    bpy.ops.export_scene.gltf(filepath=str(temp/f'{args.piece}.glb'),export_format='GLB',export_materials='EXPORT',export_texcoords=False)
    if args.mesh_only: raise SystemExit

mount=bpy.data.objects.new('Stage',None)
scene.collection.objects.link(mount)
for o in objects:
    o.parent=mount
    o.location.z-=height/2

def aim(obj,target=(0,0,0)):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def softbox(name,pos,w,h,watts,color=(1,1,1)):
    light=bpy.data.lights.new(name,'AREA')
    light.shape='RECTANGLE'
    light.size=w
    light.size_y=h
    light.energy=watts
    light.color=color
    o=bpy.data.objects.new(name,light)
    scene.collection.objects.link(o)
    o.location=pos
    aim(o)

softbox('Silk',(-3.3,-2.8,4.25),4,1.9,530,(.95,.975,1))
softbox('Grazing strip',(-2.72,.6,1.4),.48,4.8,550)
softbox('Rim',(2.44,1.65,1.8),2.35,3,980,(.91,.96,1))
softbox('Cutter',(4,-2.25,.27),.4,4.35,285,(1,.99,.97))
softbox('Low bounce',(-1,-1.94,-3.7),3,.4,130)
softbox('Floor',(1,1.5,-4),4,1.1,120)
cam=bpy.data.cameras.new('Lens')
camera=bpy.data.objects.new('Camera',cam)
scene.collection.objects.link(camera)
scene.camera=camera
cam.lens=68
distance=height*1.29*cam.lens/36

def expose(num=None):
    phase=2*pi*num/192 if num is not None else 0
    theta=radians(args.angle+13*sin(phase))
    pitch=radians(args.pitch+3.5*sin(phase))
    camera.location=Vector((0,-cos(pitch),sin(pitch)))*distance
    aim(camera)
    mount.rotation_euler=(Euler((0,radians(args.tilt+3.5*sin(phase)),0)).to_matrix() @ Matrix.Rotation(-theta,3,'Z')).to_euler()
    suffix=f'-{num:03}' if num is not None else ''
    scene.render.filepath=str(temp/f'{args.piece}{suffix}.png')
    bpy.ops.render.render(write_still=True)

if args.sequence:
    for i in range(*args.sequence): expose(i)
else: expose()
