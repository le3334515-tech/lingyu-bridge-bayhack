"""Build from explicit allowlists. Never walk a live database or a developer cache."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import argparse, json, os, subprocess, shutil, re
root=Path(__file__).resolve().parents[1]
os.chdir(root)
release=root/'release'
release.mkdir(exist_ok=True)
ap=argparse.ArgumentParser()
ap.add_argument('--windows',action='store_true')
ap.add_argument('--source',action='store_true')
ap.add_argument('--extract-to',type=Path)
args=ap.parse_args()
if not args.windows and not args.source:raise SystemExit('choose --source or --windows')
entry=['README.md','THIRD-PARTY.txt','serve.mjs','package.json','启动灵语桥.cmd','手动开启外网.cmd','停止同网服务.cmd']
models=['Qwen3-4B-Q4_K_M.gguf','asr/tokens.txt','asr/LICENSE','asr/model.int8.onnx']
tools=['service.mjs','stop.mjs','entrance.mjs','models.mjs']
media=['灵语桥-桥灯映水.mp4','灵语桥-桃花灯.png','桃花共读-双人入画.jpg','入画-投石.jpg','新手指南-手机排版.png','新手指南-完整导读.jpg','横屏首页-三个入口.jpg','小屏练习-落子.jpg','灵语桥-公网入口.html','灵语桥-公网入口.png','灵语桥.html','桃花共读.html','路演手卡.txt','视觉复核.md','灯下小桌-画笺.png','桃花共读-画笺.png','灵语桥-题图.jpg','桃花共读-横卷.jpg','听潮-两岸各一句.jpg','桃花共读-横屏演示.mp4','桃花共读-四牌动效实录.mp4','灵语桥-四张牌展开与收回.mp4']
prefix='灵语桥/'
class Bundle:
    def __init__(self, name):
        self.dest=release/name
        self.temp=self.dest.with_suffix('.partial')
        self.file=ZipFile(self.temp,'w',compression=ZIP_DEFLATED,compresslevel=4,allowZip64=True)
        self.paths=set()
    def put(self,src,rel=None,raw=False):
        p=Path(src)
        assert p.is_file() and not p.is_symlink(), p
        rel=Path(rel if rel else p).as_posix()
        assert '..' not in Path(rel).parts,rel
        assert not re.search(r'(^|/)(?:\.private|\.git|\.env.*|\.npmrc)(?:/|$)|\.(?:sqlite.*|db|pem|log|old)$|同网入口|外网入口',rel,re.I),rel
        if rel.startswith('.engine/'):assert rel[8:] in models
        assert not Path(rel).is_absolute()
        name=prefix+rel
        assert name.casefold() not in self.paths,rel
        self.paths.add(name.casefold())
        compression=ZIP_STORED if raw or p.suffix in ('.png','.jpg','.webp','.mp4','.woff2','.mp3') else ZIP_DEFLATED
        self.file.write(p,name,compress_type=compression)
    def tree(self,folder):
        for path,dirs,files in os.walk(folder,followlinks=False):
            dirs[:]=sorted(n for n in dirs if not n.startswith('.') and n not in ('node_modules','__pycache__','coverage'))
            for name in sorted(files):
                src=Path(path)/name
                if src.is_symlink() or name.lower().endswith(('.log','.pyc','.tsbuildinfo','.map')):continue
                if name.startswith('.') or name=='gitRelease.bundle':continue
                if Path(folder)==Path('dist') and src.suffix=='.svg' and name!='mark.svg':continue
                self.put(src)
    def finish(self):
        self.file.close()
        with ZipFile(self.temp) as result:
            assert result.testzip() is None
            print('CRC OK',self.dest.name,len(result.namelist()),round(self.temp.stat().st_size/1e6,2),'MB',flush=True)
        os.replace(self.temp,self.dest)
    def common(self):
        for name in entry:self.put(name)
        for folder in ['licenses','dist','api']:self.tree(folder)
        self.put('release/路演手卡.txt')
        self.put('release/路演手卡.pdf')
        self.put('release/路演手卡.html')
        self.put('release/视觉复核.md')
def dependencies(bundle):
    deps=json.loads(Path('package-lock.json').read_text(encoding='utf-8'))['packages']
    notices=[]
    for path,data in deps.items():
        if not path or data.get('dev') or not Path(path).is_dir():continue
        if path.split('/')[-1] in ['react','react-dom','scheduler','lucide-react']:continue
        if path.startswith('node_modules/@node-llama-cpp/') and path.split('/')[-1] not in ('win-x64','win-x64-vulkan'):continue
        if data.get('os') and 'win32' not in data['os']:continue
        if data.get('cpu') and 'x64' not in data['cpu']:continue
        bundle.tree(path)
        notices.append(path.replace('node_modules/','')+'  '+data['version']+'  '+data.get('license','see package'))
    text='运行时模块及许可证。原文随包保留，另见上级目录 THIRD-PARTY.txt。\n\n'+'\n'.join(sorted(notices))
    bundle.file.writestr(prefix+'licenses/运行组件.txt',text.encode('utf-8-sig'))
if args.source:
    s=Bundle('灵语桥-比赛交付包.zip')
    s.common()
    for folder in ['src','tests','scripts','public','art']:s.tree(folder)
    for f in ['index.html','package-lock.json','tsconfig.json','vite.config.ts','.gitignore','.agents/design-context.md']:s.put(f)
    for f in media:
        if not f.endswith(('.txt','.md')):s.put(Path('release')/f)
    s.finish()
if args.windows:
    node=shutil.which('node.exe')
    cloud=shutil.which('cloudflared.exe')
    assert node and cloud
    subprocess.run([node,'scripts/models.mjs','--verify'],check=True)
    s=Bundle('灵语桥-Windows免安装版.zip')
    s.common()
    for tool in tools:s.put('scripts/'+tool)
    for f in ('visits.ts','shared.ts'):s.put('src/'+f)
    for f in media:
        if f.endswith(('.html','.jpg','.png')) or f in ('桃花共读-横屏演示.mp4','灵语桥-桥灯映水.mp4'):s.put('release/'+f)
    s.put(node,'runtime/node.exe')
    s.put(cloud,'runtime/cloudflared.exe')
    dependencies(s)
    print('Runtime included. Adding original model files.',flush=True)
    for file in models:s.put('.engine/'+file,raw=True)
    s.finish()
    if args.extract_to:
        dest=args.extract_to.resolve()
        assert not dest.exists(),dest
        dest.mkdir(parents=True)
        with ZipFile(s.dest) as archive:archive.extractall(dest)
        print(dest)

