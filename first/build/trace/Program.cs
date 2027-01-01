// Read-only replay of a recorded local test using the project's managed simulation library.
// No Unity player, player profile, service, networking or input automation is involved.
using LocalModels;
using HotFix.BattleLogic;
using Photon.Deterministic;
using System.Text.Json;
using static HotFix.BattleLogic.LocalBattle;

if(args.Length is <2 or >5)throw new ArgumentException("Pass project root, replay path, optional trials JSONL path, first and last wave.");
string root=Path.GetFullPath(args[0]);
string assets=Path.Combine(root,"UnityVisual","Assets");
string dest=Path.GetFullPath(args[1]);
static void Require(bool test,string message) { if (!test) throw new InvalidDataException(message); }
byte[] Asset(string name)=>File.ReadAllBytes(Path.Combine(assets,name));
static int Cm(FP v)=>(int)Math.Round(v.RawValue/65536d*100);
static int[] HeroXY(Actor actor)=>[Cm(actor.Position.X),Cm(actor.Position.Y)];
var tableIndex=File.ReadLines(Path.Combine(root,"UnityVisual/Documentation/TableIndex.tsv")).Skip(1).Select(s=>s.Split('\t')).ToDictionary(a=>a[0]);
FPLut.Initialize(name=>Asset("Resources/lut/"+name+".bytes"));
HLog.ConsoleEnabled=false;
var tables=new LocalModelManager();
tables.InitialiseLocalModels();
foreach(var (key,model) in tables.LocalModels){
    var config=tableIndex[key];
    Require(config[2].StartsWith("Assets/Data/Tables/") && !config[2].Contains(".."),key);
    model.Initialise(key,Asset(config[2]["Assets/".Length..]));
}
HotFix.TableExtension.Init(tables);
var dir=new FPVector2[17];
for(var i=0;i<16;i++){
    var angle=i*Math.PI/8;
    dir[i+1]=new FPVector2(FP.FromRaw((long)Math.Round(65536*Math.Cos(angle))),FP.FromRaw((long)Math.Round(65536*Math.Sin(angle))));
}
if(args.Length>=3 && args[2]=="--campaign"){
    Campaign.Export(tables,assets,dest,dir,args.Length>3?int.Parse(args[3]):1,args.Length>4?int.Parse(args[4]):230);
    tables.DeInitialiseLocalModels();
    return;
}
var map=Asset("Data/Maps/Waves/SeriesS/S_1_1.bytes");
var tape=Asset("Data/Replays/ChapterInput.bytes");
var meta=File.ReadLines(Path.Combine(assets,"Data/Replays/ReplayResults.txt")).Select(x=>x.Split('\t')).Single(row=>row[0]=="1");
var expected=File.ReadLines(Path.Combine(root,"UnityPort/Reports/route.tsv")).Skip(1).Select(x=>x.Split('\t')).ToArray();
Require(meta[8]=="1027" && meta[9]=="","Expected first chapter unmodified replay profile.");
uint seed=uint.Parse(meta[8]);
var sim=new LocalBattle(new LocalChapter(tables,map,1,seed),seed) { RecordedChoices=true };
var byActor=new Dictionary<Actor,Track>(ReferenceEqualityComparer.Instance);
var tracks=new Dictionary<int,Track>();
var projectiles=new Dictionary<int,Bullet>();
var hero=new List<int[]>();
var hurt=new List<int>();
int seenWave=0,checks=0,choices=0,hitCount=0;
void CheckMilestone(){
    if(seenWave==sim.Wave && sim.State!=Phase.Cleared)return;
    seenWave=sim.Wave;
    string[] row=expected[checks++];
    string actual=string.Join('\t',sim.Wave,sim.Frame,sim.Hero.Unit.Health,sim.Hero.Unit.MaximumHealth,sim.Kills,sim.Gold,sim.TotalDamage,sim.Hero.ShotCount,string.Join(',',sim.Skills),sim.State,hitCount);
    string reference=string.Join('\t',new[]{0,1,2,3,6,7,8,9,10,11,12}.Select(j=>row[j]));
    Require(actual==reference,$"Milestone {checks}: {actual} != {reference}");
}
void Pending(){
    foreach(var w in sim.Warnings){
        if(tracks.ContainsKey(w.Id))continue;
        var p=w.Entry.Position;
        tracks.Add(w.Id,new Track(sim.Wave,w.Id,w.Entry.CharacterId,w.Start,w.End,Cm(p.X),Cm(p.Z),sim.Frame));
    }
}
void Snapshot(Actor a,bool dead){
    int f=sim.Frame;
    if(!byActor.TryGetValue(a,out var tr)){
        tr=tracks.Values.First(x=>x.wave==sim.Wave&&x.born==f&&x.id==a.Unit.Table.ID&&x.state.Count==0
                                &&x.x==Cm(a.Position.X)&&x.z==Cm(a.Position.Y));
        tr.max=checked((int)a.Unit.MaximumHealth);
        byActor.Add(a,tr);
    }
    Require(tr.born+tr.state.Count==f,"Non-contiguous actor sample");
    tr.state.Add([Cm(a.Position.X),Cm(a.Position.Y),(int)a.Motion,(int)Math.Max(0L,a.Unit.Health)]);
    if(dead)tr.died=f;
}
void Capture(){
    Pending();
    if(sim.LatestHits.Any(hit=>hit.Target.Player && hit.Change.Applied>0))hurt.Add(sim.Frame);
    hero.Add(HeroXY(sim.Hero));
    foreach(var a in sim.Enemies)Snapshot(a,false);
    foreach(var a in sim.LatestDeaths)Snapshot(a,true);
    foreach(var b in sim.Shots){
        if(b.Owner.Player)continue;
        if(!projectiles.TryGetValue(b.Id,out var line)){
            line=new Bullet(sim.Wave,byActor[b.Owner].uid,sim.Frame,b.WeaponId);
            projectiles[b.Id]=line;
        }
        Require(line.first+line.xy.Count/2==sim.Frame,"Non-contiguous shot");
        line.xy.Add(Cm(b.Position.X));line.xy.Add(Cm(b.Position.Y));
    }
}
sim.Begin();
Pending();CheckMilestone();
hero.Add(HeroXY(sim.Hero));
foreach(var key in tape){
    if(key>=128){
        Require(sim.State==Phase.Choice&&sim.Choose(key-128),"Invalid choice at "+sim.Frame);
        choices++;Pending();CheckMilestone();
        continue;
    }
    Require(sim.State==Phase.Active && key<=16,"Invalid replay command");
    sim.Step(dir[key]);
    Capture();
    foreach(var hit in sim.LatestHits)if(!hit.Target.Player)hitCount++;
    CheckMilestone();
}
Require(checks==expected.Length&&hero.Count==int.Parse(meta[3])+1 && sim.Frame==int.Parse(meta[3]),"Frame count");
Require(sim.State==Phase.Cleared && sim.Kills==int.Parse(meta[4])&&sim.TotalDamage==long.Parse(meta[6])&&choices==int.Parse(meta[7]),"Final values");
Require(tracks.Count==sim.Kills&&tracks.Values.All(t=>t.died>0&&t.died==t.born+t.state.Count-1),"Incomplete actors");
var motion=Enum.GetNames<Motion>();
var result=new {fps=LocalBattle.TickRate,seed,frames=sim.Frame,checks,choices,kills=sim.Kills,damage=sim.TotalDamage,
        motion,hero,hurt,tracks=tracks.Values.OrderBy(t=>t.uid).ToArray(),shots=projectiles.Values.ToArray()};
using(var stream=File.Open(dest,FileMode.Create,FileAccess.Write,FileShare.None))
    JsonSerializer.Serialize(stream,result,new JsonSerializerOptions{IncludeFields=true});
Console.WriteLine($"Milestones {checks}  End {sim.State}  Frames {sim.Frame}  Kills {sim.Kills}  Damage {sim.TotalDamage}  Projectiles {projectiles.Count}");
if(args.Length>=3){
    // Replay the exact prefix each time. Only the selected in-memory layout index changes.
    // Stop at clear, defeat or the end of the original wave's direction inputs.
    var baseline=sim.Chapter.Map;
    int[][] referenceHero=hero.ToArray();
    int min=args.Length>=4?int.Parse(args[3]):1, max=args.Length>=5?int.Parse(args[4]):50;
    var serializer=new JsonSerializerOptions{IncludeFields=true};
    var time=System.Diagnostics.Stopwatch.StartNew();
    using var trials=new StreamWriter(Path.GetFullPath(args[2]),false);
    int written=0;
    for(int w=min;w<=max;w++){
        int row=Array.FindIndex(expected,r=>r[0]==w.ToString()&&r[11]=="Active");
        if(row<0)continue;
        int start=int.Parse(expected[row][1]),stop=int.Parse(expected[row+1][1]);
        var level=tables.GetMission_SurvivalMission(1001000+w);
        var keys=level.firstMissionPool.Concat(level.missionPool).Distinct().ToArray();
        foreach(var key in keys){
            int idx=Array.FindIndex(baseline.MonsterData,m=>m.MapName==key);
            Require(idx>=0,key);
            if(idx==baseline.MapMonsters[w-1])continue;
            var chapter=new LocalChapter(tables,map,1,seed);
            chapter.Map.MapMonsters[w-1]=idx;
            sim=new LocalBattle(chapter,seed){RecordedChoices=true};
            sim.Begin();
            int k=0;
            while(sim.Wave!=w){
                var cmd=tape[k++];
                if(cmd>=128)Require(sim.State==Phase.Choice&&sim.Choose(cmd-128),"Choice in prefix");
                else{
                    Require(sim.State==Phase.Active,"Inactive in prefix");
                    sim.Step(dir[cmd]);
                }
            }
            var r=expected[row];
            Require(sim.State==Phase.Active&&sim.Frame==start&&chapter.LayoutName==key&&
                    sim.Kills==int.Parse(r[6])&&sim.TotalDamage==int.Parse(r[8])&&sim.Hero.Unit.Health==int.Parse(r[2])&&
                    string.Join(',',sim.Skills)==r[10]&&HeroXY(sim.Hero).SequenceEqual(referenceHero[start]),$"Prefix {w} {key}");
            tracks.Clear();byActor.Clear();hero.Clear();hurt.Clear();projectiles.Clear();
            Pending();hero.Add(HeroXY(sim.Hero));
            while(sim.Frame<stop&&sim.State==Phase.Active&&sim.ClearFrame<start+1){
                var cmd=tape[k++];
                Require(cmd<=16,"Unexpected choice inside wave "+w);
                sim.Step(dir[cmd]);
                Require(sim.Wave==w,"Unexpected transition");
                Capture();
            }
            string status=sim.ClearFrame>=start+1?"clear":sim.State==Phase.Defeated?"defeat":"cut";
            var trial=new {wave=w,key,status,last=sim.Frame,hero,hurt,
                tracks=tracks.Values.OrderBy(t=>t.uid).ToArray(),shots=projectiles.Values.ToArray()};
            trials.WriteLine(JsonSerializer.Serialize(trial,serializer));
            written++;
        }
        trials.Flush();
        Console.WriteLine($"Wave {w}   total {written} trial layouts   {time.Elapsed.TotalSeconds:F1}s");
    }
}
tables.DeInitialiseLocalModels();

sealed record Track(int wave,int uid,int id,int warn,int born,int x,int z,int queued){
    public int died, max;
    public List<int[]> state=new();
}
sealed record Bullet(int wave,int owner,int first,int weapon){
    public List<int> xy=new();
}
