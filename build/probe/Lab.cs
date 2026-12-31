// Independent formation drills. Only the local, in-memory layout selection is restricted.
// They use the battle engine's supported startIndex entry and the recorded directions
// for this segment, without a claim that a new run inherits the previous segments' state.
using LocalModels.Bean;
using HotFix.BattleLogic;
using static HotFix.BattleLogic.LocalBattle;
using System.Text.Json;

static partial class Probe {
    sealed class Job {
        public int n {get;set;}
        public int mission {get;set;}
        public int at {get;set;}
        public int duration {get;set;}
        public bool room {get;set;}
        public string name {get;set;}
        public string[] options {get;set;}
    }
    sealed class Drill {
        public int n,at,end,status,kills,index,count,from,shots;
        public string layout,map;
        [System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
        public string resolved;
        public int[][] plan;
        public List<int[]> warnings=new();
        public List<int[]> areas=new();
    }
    static LocalBattle BeginDrill(Level l,Job job,string name,uint seed,int[] loadout,bool equip){
        var row=job.room?tables.GetMission_RoomMission(job.mission):null;
        var oldBase=row?.configPool;
        var oldFirst=row?.firstConfigPool;
        try{
            if(row!=null){
                row.configPool=[name];row.firstConfigPool=[name];
            }
            var c=new LocalChapter(tables,Map(l.layout),l.id,seed,roomFile:Map,hard:l.hard,challenge:l.challenge);
            string actual=name;
            if(!job.room){
                int idx=Array.FindIndex(c.Map.MonsterData,a=>a.MapName==name);
                // MapManager.RandomMap returns index 0 when a pool key has no matching map data.
                if(idx<0){idx=0;actual=c.Map.MonsterData[0].MapName;}
                c.Map.MapMonsters[job.n-1]=idx;
            }
            var g=new LocalBattle(c,seed,job.n-1){RecordedChoices=l.campaign};
            if(loadout?.Length>=5)g.EquipPlayer(loadout[0],loadout[1],loadout[2],loadout[3],loadout[4],loadout.Skip(5).ToArray());
            else if(equip)g.EquipPlayer(10100,73101,1,75,300,new[]{1,50000,20101});
            g.Begin();
            if(g.Wave!=job.n&&g.State==Phase.Choice&&g.Frame==0&&g.Choices.Count>0)g.Choose(0);
            Check(c.LayoutName==actual&&g.Wave==job.n,l.slug+" segment "+job.n+" expected "+actual+" got "+c.LayoutName+" wave "+g.Wave);
            return g;
        }finally{
            if(row!=null){row.configPool=oldBase;row.firstConfigPool=oldFirst;}
        }
    }
    static void Lab(Level l,string source,string target){
        var (seed,profile,tape,equip)=Load(l);
        var directions=tape.Where(x=>x<128).ToArray();
        var jobs=JsonSerializer.Deserialize<Job[]>(File.ReadAllText(source),options);
        var maps=new Dictionary<string,Geo>();
        var units=new List<PathTrace>();
        var bullets=new List<BulletTrace>();
        var attempts=new List<Drill>();
        foreach(var job in jobs){
            Check(job.at+job.duration<=directions.Length,"input length");
            foreach(var key in job.options){
                var g=BeginDrill(l,job,key,seed,profile,equip);
                var m=g.Chapter.Map;
                if(!maps.ContainsKey(m.MapDataPath))maps[m.MapDataPath]=new Geo(m);
                var drill=new Drill{n=job.n,at=job.at,map=m.MapDataPath,layout=key,index=units.Count,from=bullets.Count};
                if(g.Chapter.LayoutName!=key)drill.resolved=g.Chapter.LayoutName;
                attempts.Add(drill);
                if(job.duration==0||g.State!=Phase.Active){
                    drill.plan=new Definition(g.Chapter).plan;
                    continue;
                }
                var actors=new Dictionary<Actor,PathTrace>(ReferenceEqualityComparer.Instance);
                var shots=new Dictionary<Shot,BulletTrace>(ReferenceEqualityComparer.Instance);
                var warned=new HashSet<int>();
                var fields=new HashSet<(int,int,int,int,int)>();
                void Capture(Actor a,int side){
                    if(a==null)return;
                    if(!actors.TryGetValue(a,out var v)||v.last<g.Frame-1){
                        v=new PathTrace{i=units.Count,unit=a.Unit.Table.ID,n=job.n,side=side,role=a.RoleId,slot=a.TeamSlot,
                             max=a.Unit.MaximumHealth,r=Cm(a.Unit.Radius),boss=a.Unit.Boss?1:0,aiSpeed=Cm(a.Unit.Speed),range=Cm(a.Unit.Range)};
                        actors[a]=v;units.Add(v);
                    }
                    v.Append(g.Frame,Cm(a.Position.X),Cm(a.Position.Y),(int)a.Motion,a.Unit.Health);
                }
                void Sample(){
                    Capture(g.Hero,0);
                    foreach(var a in g.Teammates)Capture(a,1);
                    foreach(var a in g.Enemies)Capture(a,a.Friendly?1:2);
                    foreach(var a in g.LatestDeaths)Capture(a,a==g.Hero?0:a.Friendly?1:2);
                    foreach(var w in g.Warnings)if(warned.Add(w.Id))
                        drill.warnings.Add([job.n,w.Entry.CharacterId,w.Start,w.End,Cm(w.Entry.Position.X),Cm(w.Entry.Position.Z)]);
                    foreach(var d in g.Areas){
                        if(d.Owner?.Friendly==true)continue;
                        int x=Cm(d.Position.X),z=Cm(d.Position.Y),r=Cm(d.Radius);
                        if(fields.Add((d.Start,d.End,x,z,r)))drill.areas.Add([d.Start,d.End,x,z,r,2]);
                    }
                    foreach(var b in g.Shots){
                        if(b.Owner==null||b.Owner.Friendly||b.Owner==g.Hero)continue;
                        if(!shots.TryGetValue(b,out var line)||line.last<g.Frame-1){
                            line=new BulletTrace{side=2,weapon=b.WeaponId,owner=actors.TryGetValue(b.Owner,out var person)?person.i:-1};
                            shots[b]=line;bullets.Add(line);
                        }
                        line.Append(g.Frame,Cm(b.Position.X),Cm(b.Position.Y));
                    }
                }
                Sample();
                while(g.Frame<job.duration&&g.State==Phase.Active&&g.ClearFrame==0){
                    g.Step(inputs[directions[job.at+g.Frame]]);
                    Check(g.Wave==job.n,"unexpected transition "+key);
                    Sample();
                }
                drill.end=g.Frame;drill.kills=g.Kills;
                drill.count=units.Count-drill.index;drill.shots=bullets.Count-drill.from;
                drill.status=g.ClearFrame>0||g.State==Phase.Cleared?1:g.State==Phase.Defeated?2:g.State==Phase.Choice?4:3;
                Check(drill.end<=job.duration&&drill.end>0,"duration "+key);
            }
        }
        foreach(var a in units)a.distance=Math.Round(a.distance,2);
        var info=new{l.slug,seed,points=bullets.Sum(b=>b.seq.Count/2),samples=units.Sum(a=>a.seq.Count/4),
            frames=attempts.Sum(d=>d.end),results=Enumerable.Range(0,5).Select(q=>attempts.Count(d=>d.status==q)).ToArray()};
        Gzip(target+".writing",new{info,maps,attempts,units,bullets});
        File.Move(target+".writing",target,true);
    }
}
