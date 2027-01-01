using LocalModels;
using HotFix.BattleLogic;
using Photon.Deterministic;
using System.Text.Json;
using System.IO.Compression;
using static HotFix.BattleLogic.LocalBattle;

// One continuous recording per chapter. Timed spawns and bullets may span several events.
internal static class Campaign
{
    static int Cm(FP v) => (int)Math.Round(v.RawValue / 65536d * 100);
    sealed record Monster(int uid, int id, bool boss, int warn, int born, int x, int z, long max)
    {
        public int died;
        public List<int> state = new();
    }
    sealed record Projectile(int owner, int first, int weapon)
    {
        public List<int> xy = new();
    }
    static readonly JsonSerializerOptions Json = new() { IncludeFields = true };
    public static void Export(LocalModelManager tables, string assets, string output, FPVector2[] directions, int first, int last)
    {
        Directory.CreateDirectory(output);
        var maps = Directory.EnumerateFiles(Path.Combine(assets,"Data/Maps/Waves"), "*.bytes", SearchOption.AllDirectories)
            .GroupBy(p=>Path.GetFileNameWithoutExtension(p)).ToDictionary(g=>g.Key,g=>g.First());
        byte[] Map(string key) => File.ReadAllBytes(maps[key]);
        var results = File.ReadLines(Path.Combine(assets,"Data/Replays/ReplayResults.txt")).Skip(1)
            .Select(line=>line.Split('\t')).ToDictionary(r=>int.Parse(r[0]));
        var failures = new List<int>();
        for (int id=first;id<=last;id++)
        {
            try
            {
                var row=results[id];
                var seed=uint.Parse(row[8]);
                var cfg=tables.GetChapter_MainChapter(id);
                var chapter=new LocalChapter(tables,Map(cfg.dataPath),id,seed,roomFile:Map);
                var sim=new LocalBattle(chapter,seed) { RecordedChoices=true };
                if (row[9].Length>0) {
                    var set=Array.ConvertAll(row[9].Split(','),int.Parse);
                    sim.EquipPlayer(set[0],set[1],set[2],set[3],set[4],set.Skip(5).ToArray());
                }
                var tape=File.ReadAllBytes(Path.Combine(assets,"Data/Replays",id==1?"ChapterInput.bytes":$"Practice/Route{id}.bytes"));
                var actors=new Dictionary<Actor,Monster>(ReferenceEqualityComparer.Instance);
                var shots=new Dictionary<int,Projectile>();
                var hero=new List<int>();
                var hurt=new List<int>();
                var events=new List<object>();
                var alerts=new Dictionary<int,Warning>();
                var registered=new HashSet<int>();
                int seen=0,unmatched=0;
                void Progress() {
                    if (seen!=sim.Wave) {
                        seen=sim.Wave;
                        var a=chapter.Current;
                        events.Add(new {n=seen,f=sim.Frame,key=chapter.LayoutName,map=chapter.Map.MapDataPath,
                            type=a.missinType,mission=a.id,hs=a.hpUpgrade,atk=a.attackUp,
                            bounds=new[]{Cm(sim.Lower.X),Cm(sim.Lower.Y),Cm(sim.Upper.X),Cm(sim.Upper.Y)}});
                    }
                    foreach(var w in sim.Warnings) if(registered.Add(w.Id)) alerts.Add(w.Id,w);
                }
                void Sample(Actor a, bool dead) {
                    var f=sim.Frame;
                    var x=Cm(a.Position.X);
                    var z=Cm(a.Position.Y);
                    if (!actors.TryGetValue(a,out var line)) {
                        var unit=a.Unit.Table.ID;
                        int warn=f,match=-1;
                        foreach (var entry in alerts) {
                            var w=entry.Value;
                            if (w.End>f || w.Entry.CharacterId!=unit)continue;
                            if (x!=Cm(w.Entry.Position.X) || z!=Cm(w.Entry.Position.Z))continue;
                            match=entry.Key;
                            warn=w.Start;
                            break;
                        }
                        if(match>=0)alerts.Remove(match);
                        else unmatched++;
                        line=new Monster(actors.Count+1,unit,a.Unit.Boss,warn,f,x,z,a.Unit.MaximumHealth);
                        actors.Add(a,line);
                    }
                    if(line.born+line.state.Count/4!=f)throw new InvalidDataException("Non-contiguous track");
                    line.state.Add(x);line.state.Add(z);line.state.Add((int)a.Motion);
                    line.state.Add(checked((int)Math.Max(0L,a.Unit.Health)));
                    if(dead)line.died=f;
                }
                void Capture() {
                    Progress();
                    hero.Add(Cm(sim.Hero.Position.X));hero.Add(Cm(sim.Hero.Position.Y));
                    if (sim.LatestHits.Any(hit=>hit.Target.Player&&hit.Change.Applied>0))hurt.Add(sim.Frame);
                    foreach(var a in sim.Enemies)Sample(a,false);
                    foreach(var a in sim.LatestDeaths)Sample(a,true);
                    foreach(var q in sim.Shots) {
                        if(q.Owner.Player)continue;
                        if(!shots.TryGetValue(q.Id,out var p)){
                            p=new Projectile(actors[q.Owner].uid,sim.Frame,q.WeaponId);
                            shots.Add(q.Id,p);
                        }
                        if(p.first+p.xy.Count/2!=sim.Frame)throw new InvalidDataException("Non-contiguous bullet");
                        p.xy.Add(Cm(q.Position.X));p.xy.Add(Cm(q.Position.Y));
                    }
                }
                sim.Begin();Capture();
                foreach (byte key in tape) {
                    if(key>=128) {
                        if(sim.State!=Phase.Choice||!sim.Choose(key-128))throw new InvalidDataException("Invalid choice");
                        Progress();
                    } else {
                        if(sim.State!=Phase.Active)throw new InvalidDataException("Invalid step");
                        sim.Step(directions[key]);
                        Capture();
                    }
                }
                var result=string.Join('\t',id,sim.State,sim.Wave,sim.Frame,sim.Kills,sim.Hero.Unit.Health,sim.TotalDamage,sim.Skills.Count);
                if(result!=string.Join('\t',row.Take(8)) || sim.State!=Phase.Cleared || hero.Count!=2*(sim.Frame+1))
                    throw new InvalidDataException(result);
                var record=new {id,mode=chapter.Mode,seed,events,hero,hurt,tracks=actors.Values,shots=shots.Values};
                string dest=Path.Combine(output,id+".json.gz");
                using (var fs=File.Create(dest+".tmp"))
                using (var gz=new GZipStream(fs,CompressionLevel.Fastest))JsonSerializer.Serialize(gz,record,Json);
                File.Move(dest+".tmp",dest,true);
                Console.WriteLine($"OK {id} {chapter.Mode} events {events.Count} actors {actors.Count}/{sim.Kills} shots {shots.Count} unmatched {unmatched}");
            }
            catch(Exception ex) { failures.Add(id); Console.Error.WriteLine($"ERROR {id} {ex}"); }
        }
        if(failures.Count>0)throw new InvalidDataException("Failed: "+string.Join(",",failures));
    }
}
