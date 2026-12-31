// Offline, read-only analysis of the catalog and the recorded verification routes.
using System.Numerics;
using LocalModels;
using HotFix.BattleLogic;
using Photon.Deterministic;
using static HotFix.BattleLogic.LocalBattle;
using System.Text.Json;
using System.IO.Compression;
using System.Diagnostics;
using System.Globalization;

static partial class Probe {
    static float Float(FP value)=>value.RawValue/65536f;
    static int Cm(FP v)=>(int)Math.Round(v.RawValue/65536d*100);
    static Vector2 Vec(FPVector2 v)=>new(Float(v.X),Float(v.Y));
    static readonly FPVector2[] inputs=Enumerable.Range(0,17).Select(n=>{
        if(n==0)return default;
        double a=(n-1)*Math.PI/8;
        return new FPVector2(FP.FromRaw((int)Math.Round(Math.Cos(a)*65536)),FP.FromRaw((int)Math.Round(Math.Sin(a)*65536)));
    }).ToArray();
    static readonly JsonSerializerOptions options=new(){IncludeFields=true};
    static readonly LocalModelManager tables=new();
    static readonly Dictionary<string,byte[]> maps=new();
    static readonly Dictionary<string,string> mapFiles=new();
    static string root,project,assets,cache,checks;
    static byte[] Asset(string name)=>File.ReadAllBytes(Path.Combine(assets,name));
    static byte[] Map(string key){
        if(!maps.TryGetValue(key,out var data))maps[key]=data=File.ReadAllBytes(mapFiles[key]);
        return data;
    }
    static void Check(bool valid,string message){if(!valid)throw new InvalidDataException(message);}
    static IEnumerable<string[]> Tsv(string name)=>File.ReadLines(name).Skip(1).Where(x=>x.Length!=0).Select(x=>x.Split('\t'));
    static void Init(string cwd){
        root=Path.GetFullPath(cwd);project=Path.Combine(root,"UnityVisual");
        assets=Path.Combine(project,"Assets");cache=Path.GetFullPath(Environment.GetEnvironmentVariable("ATLAS_CACHE")??Path.Combine(root,"Game-Analysis","build","cache"));
        checks=Path.Combine(project,"Documentation","Checks");
        FPLut.Initialize(s=>Asset("Resources/lut/"+s+".bytes"));HLog.ConsoleEnabled=false;
        tables.InitialiseLocalModels();
        var index=Tsv(Path.Combine(project,"Documentation","TableIndex.tsv")).ToDictionary(x=>x[0]);
        foreach(var (name,model) in tables.LocalModels){
            string path=index[name][2];
            Check(path.StartsWith("Assets/Data/Tables/")&&!path.Contains(".."),path);
            model.Initialise(name,Asset(path[7..]));
        }
        HotFix.TableExtension.Init(tables);
        foreach(string file in Directory.GetFiles(Path.Combine(assets,"Data/Maps/Waves"),"*.bytes",SearchOption.AllDirectories))
            mapFiles.Add(Path.GetFileNameWithoutExtension(file),file);
        Directory.CreateDirectory(cache);
    }
    sealed record Level(string mode,int id,string title,string layout,int type,string expected,int waves,LocalChallenge challenge){
        internal string slug=>mode+"-"+id+(mode=="pvp"?"-"+layout:"");
        internal bool campaign=>challenge==null;
        internal bool hard=>mode=="hard";
        internal string Commands=>Path.Combine(cache,"inputs",slug+".bytes");
        internal string Pack=>Path.Combine(cache,"packs",slug+".json.gz");
        internal string Note=>Path.Combine(cache,"entries",slug+".json");
        internal LocalBattle Start(bool equip,uint seed=1027,int[] loadout=null,int at=0){
            var chapter=new LocalChapter(tables,Map(layout),id,seed,roomFile:Map,hard:hard,challenge:challenge);
            var sim=new LocalBattle(chapter,seed,at){RecordedChoices=campaign};
            if(loadout?.Length>=5)sim.EquipPlayer(loadout[0],loadout[1],loadout[2],loadout[3],loadout[4],loadout.Skip(5).ToArray());
            else if(equip)sim.EquipPlayer(10100,73101,1,75,300,new[]{1,50000,20101});
            sim.Begin();
            return sim;
        }
    }
    static IEnumerable<Level> Levels(){
        foreach(var mode in new[]{"normal","hard"}){
            foreach(var r in Tsv(Path.Combine(checks,mode=="normal"?"NormalStages.tsv":"HardStages.tsv"))){
                int id=int.Parse(r[0]);
                var chapter=tables.GetChapter_MainChapter(id);
                yield return new Level(mode,id,r[9],chapter.dataPath,chapter.chapterType,
                    string.Join("/",r[1],r[3],r[4],r[6]),int.Parse(r[2]),null);
            }
        }
        var reference=Tsv(Path.Combine(checks,"ModeDetails.tsv")).ToDictionary(r=>(r[0],int.Parse(r[1]),r[4]));
        foreach(var c in LocalChallenge.All(tables)){
            var r=reference[(c.Key,c.Config.id,c.Layout)];
            Check(c.Config.chapterType==int.Parse(r[2])&&c.ResourceKey==r[3]&&r[11]=="",c.ResourceKey);
            yield return new Level(c.Key,c.Config.id,c.Title,c.Layout,c.Config.chapterType,
                string.Join("/",r[7],r[8],r[9],r[10]),int.Parse(r[5]),c);
        }
    }
    static string Outcome(LocalBattle g)=>string.Join("/",g.State,g.Frame,g.Kills,g.TotalDamage);
    static FPVector2 RushDirection(LocalBattle game){
        var hp=game.RushView.TargetHP;
        int lane=Array.IndexOf(hp,hp.Max());
        int x=hp[lane]>0?lane*3-3:0;
        return new FPVector2(Math.Sign(x*65536L-game.Hero.Position.X.RawValue),0);
    }
    // Use the project QA pilot, choosing the first skill as in VerifyChallenges.
    static string Pilot(Level level,bool equip,bool save){
        var game=level.Start(equip);
        Check(game.Chapter.Count==level.waves,"stage count "+level.slug);
        var pilot=new Planner(5);
        int prev=0;
        var tape=new List<byte>{(byte)(equip?1:0)};
        for(int n=0;n<47000;n++){
            if(game.State==Phase.Choice){
                Check(game.Choose(0),"invalid choice");
                tape.Add(128);continue;
            }
            if(game.State!=Phase.Active)break;
            if(game.PumpkinRush){
                var dir=RushDirection(game);
                tape.Add((byte)(dir.X.RawValue==0?0:dir.X.RawValue>0?1:9));
                game.Step(dir);
            }else{
                prev=pilot.ChallengeInput(game,prev);
                tape.Add((byte)prev);game.Step(inputs[prev]);
            }
        }
        string result=Outcome(game);
        if(save&&result==level.expected)File.WriteAllBytes(level.Commands,tape.ToArray());
        return result;
    }
    static int Main(string[] args){
        CultureInfo.CurrentCulture=CultureInfo.InvariantCulture;
        Init(args[0]);
        var levels=Levels().ToArray();
        Check(levels.Length==4614&&levels.Select(l=>l.slug).Distinct().Count()==levels.Length,"inventory");
        var timer=Stopwatch.StartNew();
        foreach(string dir in new[]{"inputs","packs","entries","logs"})Directory.CreateDirectory(Path.Combine(cache,dir));
        if(args[1]=="list"){
            File.WriteAllText(Path.Combine(cache,"inventory.json"),JsonSerializer.Serialize(levels.Select(l=>new{
                l.mode,l.slug,l.id,l.title,l.layout,l.type,l.expected,l.waves,
                room=l.challenge?.MatchMap?.id??0,style=l.challenge?.Stage.mapStyle??tables.GetChapter_MainChapter(l.id).mapStyle
            }),options));
            Console.WriteLine($"{levels.Length} stages, {mapFiles.Count} maps.");
            return 0;
        }
        int part=int.Parse(args.ElementAtOrDefault(2)??"0"),parts=int.Parse(args.ElementAtOrDefault(3)??"1");
        string action=args[1],only=args.ElementAtOrDefault(4)??"";
        bool quick=action=="test",gen=action.StartsWith("collect");
        bool Selected(Level l)=>only switch{
            "late-jungle"=>l.mode=="jungle"&&l.id>=23201,
            "other"=>!l.campaign&&l.mode!="jungle"&&l.mode!="tower"&&l.mode!="gold",
            ""=>true,
            _=>only.Split(',').Any(s=>l.mode==s||l.slug==s)
        };
        bool lab=action=="lab"||action=="lab!";
        string work=Path.Combine(cache,"jobs"),storage=Path.Combine(cache,"drills");
        if(lab)Directory.CreateDirectory(storage);
        var requested=levels.Where(l=>lab?File.Exists(Path.Combine(work,l.slug+".json")):gen||!l.campaign).Where(Selected);
        if(quick)requested=requested.GroupBy(l=>l.mode).Select(g=>g.First());
        int done=0,fail=0,skipped=0;
        foreach(var l in requested.Where((l,i)=>i%parts==part)){
            try{
                if(lab){
                    var target=Path.Combine(storage,l.slug+".gz");
                    if(action=="lab"&&File.Exists(target)){skipped++;continue;}
                    Lab(l,Path.Combine(work,l.slug+".json"),target);
                    if(done%3==0)Console.WriteLine($"{part}/{parts} {l.slug} {done+1} drills in {timer.Elapsed.TotalSeconds:F1}s");
                }else if(gen){
                    if(File.Exists(l.Note)&&File.Exists(l.Pack)&&action!="collect!") {skipped++;continue;}
                    if(!l.campaign&&!File.Exists(l.Commands)){skipped++;continue;}
                    Collect(l);
                }else{
                    if(!quick&&File.Exists(l.Commands)){skipped++;continue;}
                    string a=Pilot(l,true,!quick),b="";
                    if(quick||a!=l.expected)b=Pilot(l,false,!quick);
                    if(quick)Console.WriteLine($"{l.slug} expected {l.expected} equip {(a==l.expected?"OK":a)} plain {(b==l.expected?"OK":b)}");
                    Check(a==l.expected||b==l.expected,"expected "+l.expected+" equipped "+a+" plain "+b);
                }
                if(++done%25==0)Console.WriteLine($"{part}/{parts} {l.slug} ok {done} failed {fail} elapsed {timer.Elapsed.TotalSeconds:F1}s");
            }catch(Exception ex){
                Console.WriteLine($"FAIL {l.slug} {ex.Message}");
                File.WriteAllText(Path.Combine(cache,"logs",l.slug+"-"+action.Replace("!","")+".txt"),ex.ToString());
                fail++;
            }
        }
        tables.DeInitialiseLocalModels();
        Console.WriteLine($"{action} {part}/{parts} OK {done}, failures {fail}, cached {skipped} in {timer.Elapsed.TotalSeconds:F1}s");
        return fail==0?0:1;
    }
}
