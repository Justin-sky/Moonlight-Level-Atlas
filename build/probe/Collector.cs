using LocalModels;
using LocalModels.Bean;
using HotFix.BattleLogic;
using Photon.Deterministic;
using static HotFix.BattleLogic.LocalBattle;
using System.Text.Json;
using System.IO.Compression;
using System.Text.Json.Serialization;

static partial class Probe {
    sealed class Geo {
        public int width,height;
        public int[] origin,bound,born,sky;
        public bool air;
        public string tiles;
        public int[][] water,stones,blocks,walk,doors,items,deco;
        public Geo(MissionData m){
            int[] Rect(MapRect r)=>[r.X,r.Y,r.Width,r.Height];
            int[] World(MapRect r)=>[Cm(r.LeftInGame),Cm(r.TopInGame),Cm(r.RightInGame),Cm(r.BottomInGame)];
            width=m.Width;height=m.Height;
            origin=[Cm(m.ZeroPoint.X),Cm(m.ZeroPoint.Z)];bound=World(m.Bound);sky=World(m.SkyBound);air=m.HasSky;
            born=[Cm(m.BornPos.X),Cm(m.BornPos.Z)];
            tiles=Convert.ToBase64String(m.MapTiles);
            Check(m.MapTiles.Length==m.Width*m.Height,"tiles");
            water=m.WaterRects.Select(Rect).ToArray();stones=m.StoneRects.Select(Rect).ToArray();
            blocks=m.ColliderRects.Select(Rect).ToArray();walk=m.Rects.Select(Rect).ToArray();
            doors=m.Doors.Select(v=>new[]{v.doorType,Cm(v.position.X),Cm(v.position.Z)}).ToArray();
            items=m.MapItems.Select(v=>new[]{v.poolID,Cm(v.position.X),Cm(v.position.Z)}).ToArray();
            deco=m.Decorations.Select(v=>new[]{v.DecorationId,Cm(v.Position.X),Cm(v.Position.Z),v.Width,v.Height,(int)v.ObstacleType,(int)v.SpecialType}).ToArray();
        }
    }
    sealed class Definition {
        public int n,id,type,notice=-1,clock=-1,clear;
        public long hpUp,atkUp;
        public string map,layout;
        public int[] ids,organ;
        public int[][] plan;
        public string[] pool;
        public Definition(LocalChapter c){
            var r=c.Current;
            n=c.Index+1;id=r.id;type=r.missinType;hpUp=r.hpUpgrade;atkUp=r.attackUp;
            map=c.Map.MapDataPath;layout=c.LayoutName;
            organ=r.organ??[];
            pool=(r.firstMissionPool??[]).Concat(r.missionPool??[]).Distinct().Where(s=>!string.IsNullOrEmpty(s)).ToArray();
            plan=c.Spawns.Select(s=>new[]{s.CharacterId,Cm(s.Position.X),Cm(s.Position.Z),Frame(s.Delay),Frame(s.Warning)}).ToArray();
            var x=c.TimedMission;
            if(x!=null){
                notice=x.noticType;clock=x.time;clear=x.clearType;
                ids=new[]{x.EntityId,x.EntityId2,x.EntityId3,x.EntityId4,x.EntityId5}.Where(v=>v!=null).SelectMany(v=>v).Where(i=>i>0).Distinct().ToArray();
            }else ids=plan.Select(v=>v[0]).Distinct().ToArray();
        }
        static int Frame(FP t)=>(int)((t.RawValue*TickRate+32768L)>>16);
    }
    sealed class Interval {
        public int n,at,until,from,kills,peak,peakAt,level,loop;
        public long baseline,damage,life;
        public string map,layout;
        public Interval(LocalBattle g){
            n=g.Wave;at=until=peakAt=g.Frame;from=g.Kills;baseline=g.TotalDamage;
            life=g.Hero.Unit.Health;level=g.Skills.Count;loop=g.Chapter.SurvivalLoops;
            map=g.Chapter.Map.MapDataPath;layout=g.Chapter.LayoutName;
        }
        public void End(LocalBattle g){until=g.Frame;kills=g.Kills-from;damage=g.TotalDamage-baseline;}
    }
    sealed class PathTrace {
        public int i,unit,n,side,role,slot,at,x,z,r,boss,first=-1,charge=-1,attack=-1,aiSpeed,range;
        public long max;
        public List<long> seq=new();
        public double distance;
        [JsonIgnore] public int last=-1,px,pz;
        public void Append(int f,int ax,int az,int action,long life){
            if(last==f)return;
            if(last<0){at=f;x=px=ax;z=pz=az;}
            else Check(last==f-1,"gap in actor stream");
            int dx=ax-px,dz=az-pz;
            if(dx!=0||dz!=0){
                if(first<0)first=f;
                distance+=Math.Sqrt((double)dx*dx+(double)dz*dz)*.01;
            }
            if(action==4&&charge<0)charge=f;
            if(action==3&&attack<0)attack=f;
            seq.Add(dx);seq.Add(dz);seq.Add(action);seq.Add(Math.Max(0,life));
            px=ax;pz=az;last=f;
        }
    }
    sealed class BulletTrace {
        public int at,side,weapon,owner,x,z;
        public List<int> seq=new();
        [JsonIgnore] public int last=-1,px,pz;
        public void Append(int f,int ax,int az){
            if(last==f)return;
            if(last<0){at=f;x=px=ax;z=pz=az;}
            seq.Add(ax-px);seq.Add(az-pz);px=ax;pz=az;last=f;
        }
    }
    static void Gzip(string dest,object value){
        using var stream=File.Create(dest);
        using var zip=new GZipStream(stream,CompressionLevel.Fastest);
        JsonSerializer.Serialize(zip,value,options);
    }
    static (uint seed,int[] profile,byte[] tape,bool equip) Load(Level level){
        if(!level.campaign){
            byte[] file=File.ReadAllBytes(level.Commands);
            return (1027,null,file[1..],file[0]==1);
        }
        int id=level.id;
        string prefix=Path.Combine(root,"UnityPort","Reports",level.hard?"CommandsHard":"Commands",id.ToString());
        uint seed=File.Exists(prefix+".seed")?uint.Parse(File.ReadAllText(prefix+".seed")):1027;
        int[] profile=File.Exists(prefix+".profile")?File.ReadAllText(prefix+".profile").Split(',').Select(int.Parse).ToArray():[];
        var tape=File.ReadAllBytes(prefix+".bytes");
        if(!level.hard){
            string r=id==1?"ChapterInput":"Practice/Route"+id;
            Check(tape.SequenceEqual(Asset("Data/Replays/"+r+".bytes")),"normal tape copy differs");
        }
        return (seed,profile,tape,false);
    }
    static void Collect(Level l){
        var (seed,profile,tape,equip)=Load(l);
        var g=l.Start(equip,seed,profile);
        var ch=g.Chapter;
        Check(ch.Count==l.waves,"count "+ch.Count+" vs "+l.waves);
        var mapsSeen=new Dictionary<string,Geo>();
        var defs=new Definition[ch.Count];
        var events=new List<Interval>();
        var units=new List<PathTrace>();
        var bullets=new List<BulletTrace>();
        var warnings=new List<int[]>();
        var areas=new List<int[]>();
        var results=new List<long[]>();
        var choices=new List<object>();
        var score=new List<int[]>();
        var objectives=new List<long[]>();
        var ball=new List<int[]>();
        var match=g.Brawl||g.Football?new MatchLog(g):null;
        var guard=g.Chapter.Challenge?.Config as Chapter_Pet;
        var seedModel=guard==null?null:tables.GetChapter_Seed(guard.seed);
        int priorEnergy=-1,priorSeedLevel=-1;
        var prevAreas=new HashSet<(int,int,int,int,int)>();
        var seenWarnings=new HashSet<int>();
        var actors=new Dictionary<Actor,PathTrace>(ReferenceEqualityComparer.Instance);
        var shots=new Dictionary<Shot,BulletTrace>(ReferenceEqualityComparer.Instance);
        var custom=new Dictionary<(int,long),PathTrace>();
        var rushArrows=new Dictionary<long,BulletTrace>();
        int priorKills=-1;
        long priorDamage=-1,priorSeed=-1;
        int priorRound=-1,priorOpponent=-1,priorWave=-1,priorLoop=-1,peak=0,peakAt=0;
        int actorNum=0;
        Interval active=null;
        void GeoFor(LocalChapter c){
            var m=c.Map;
            if(!mapsSeen.ContainsKey(m.MapDataPath))mapsSeen[m.MapDataPath]=new Geo(m);
        }
        void CheckWave(){
            if(ch.Index<0||priorWave==g.Wave&&priorLoop==ch.SurvivalLoops)return;
            active?.End(g);
            priorWave=g.Wave;priorLoop=ch.SurvivalLoops;
            GeoFor(ch);
            defs[ch.Index]??=new Definition(ch);
            active=new Interval(g);
            events.Add(active);
        }
        void Creature(Actor a,int side){
            if(a==null)return;
            int f=g.Frame;
            if(!actors.TryGetValue(a,out var track)||track.last<f-1){
                track=new PathTrace{i=actorNum++,unit=a.Unit.Table.ID,n=g.Wave,side=side,role=a.RoleId,slot=a.TeamSlot,
                    max=a.Unit.MaximumHealth,r=Cm(a.Unit.Radius),boss=a.Unit.Boss?1:0,aiSpeed=Cm(a.Unit.Speed),range=Cm(a.Unit.Range)};
                units.Add(track);actors[a]=track;
            }
            track.Append(f,Cm(a.Position.X),Cm(a.Position.Y),(int)a.Motion,a.Unit.Health);
        }
        void Special(long id,int side,int code,int x,int z,long life,long max,int radius){
            if(!custom.TryGetValue((side,id),out var a)||a.last<g.Frame-1){
                a=new PathTrace{i=actorNum++,unit=code,n=g.Wave,side=side,max=max,r=radius,slot=-1};
                custom[(side,id)]=a;units.Add(a);
            }
            a.Append(g.Frame,x,z,a.last!=-1&&(a.px!=x||a.pz!=z)?1:0,life);
        }
        long[] rushPrev=null;
        void Rush(){
            var v=g.RushView;
            if(v==null||v.Config==null)return;
            var config=v.Config;
            foreach(var e in v.Enemies)Special(e.Id,2,e.EntityId,Cm(e.Lateral),Cm(e.Forward),e.HP,e.HP,33);
            foreach(var e in v.Minions)Special(e.Id,1,-1,Cm(e.Lateral),Cm(e.Forward),e.HP,e.MaxHP,19);
            foreach(var e in v.Arrows){
                if(!rushArrows.TryGetValue(e.ArrowId,out var b)||b.last<g.Frame-1){
                    b=new BulletTrace{side=0,owner=-1};
                    rushArrows[e.ArrowId]=b;bullets.Add(b);
                }
                b.Append(g.Frame,Cm(e.Lateral),Cm(e.Forward));
            }
            long[] hp=v.TargetHP.Select(q=>(long)q).ToArray();
            if(rushPrev==null||!hp.SequenceEqual(rushPrev)){
                objectives.Add(new long[]{g.Frame}.Concat(hp).ToArray());rushPrev=hp;
            }
            for(int s=0;s<3;s++)if(v.TargetHP[s]>0)
                Special(-1-s,2,-2-s,Cm(config.TargetLateral[s]),Cm(config.TargetForward[s]),v.TargetHP[s],config.TargetHP[s],58);
        }
        void Sample(){
            CheckWave();
            int n=g.Wave,f=g.Frame,count=0;
            if(g.Kills!=priorKills||g.TotalDamage!=priorDamage){
                results.Add([f,g.Kills,g.TotalDamage]);priorKills=g.Kills;priorDamage=g.TotalDamage;
            }
            if(g.PlayerRounds!=priorRound||g.OpponentRounds!=priorOpponent){
                score.Add([f,g.PlayerRounds,g.OpponentRounds]);priorRound=g.PlayerRounds;priorOpponent=g.OpponentRounds;
            }
            if(g.SeedMaxHealth>0&&(g.SeedHealth!=priorSeed||priorSeedLevel!=g.SeedLevel||priorEnergy!=Cm(g.SeedEnergy))){
                int current=g.SeedLevel-1;
                int goal=seedModel!=null&&g.SeedLevel<seedModel.MaxLevel&&current<seedModel.Exps.Length?Cm(seedModel.Exps[current]):0;
                priorEnergy=Cm(g.SeedEnergy);priorSeedLevel=g.SeedLevel;priorSeed=g.SeedHealth;
                objectives.Add([f,g.SeedHealth,g.SeedMaxHealth,g.SeedLevel,priorEnergy,goal]);
            }
            if(g.Football)ball.Add([Cm(g.BallPosition.X),Cm(g.BallPosition.Y),g.BallHolderSlot]);
            match?.Append(g);
            foreach(var w in g.Warnings)if(seenWarnings.Add(w.Id)){
                warnings.Add([n,w.Entry.CharacterId,w.Start,w.End,Cm(w.Entry.Position.X),Cm(w.Entry.Position.Z),f]);
            }
            Creature(g.Hero,0);
            foreach(var a in g.Teammates)Creature(a,1);
            foreach(var a in g.Enemies){Creature(a,a.Friendly?1:2);if(a.Unit.Alive&&!a.Friendly)count++;}
            foreach(var a in g.LatestDeaths)if(a!=null)Creature(a,a==g.Hero?0:a.Friendly?1:2);
            if(g.PumpkinRush){
                Rush();
                var v=g.RushView;
                if(v!=null)count+=v.Enemies.Count+v.TargetHP.Count(q=>q>0);
            }
            if(count>peak){peak=count;peakAt=f;}
            if(active!=null&&count>active.peak){active.peak=count;active.peakAt=f;}
            foreach(var a in g.Areas){
                int x=Cm(a.Position.X),z=Cm(a.Position.Y),r=Cm(a.Radius);
                if(prevAreas.Add((a.Start,a.End,x,z,r)))areas.Add([a.Start,a.End,x,z,r,a.Owner?.Friendly==true?1:2]);
            }
            foreach(var b in g.Shots){
                if(b.Owner==null)continue;
                if(!shots.TryGetValue(b,out var line)||line.last<f-1){
                    int who=actors.TryGetValue(b.Owner,out var person)?person.i:-1;
                    line=new BulletTrace{side=b.Owner==g.Hero?0:b.Owner.Friendly?1:2,weapon=b.WeaponId,owner=who};
                    bullets.Add(line);shots[b]=line;
                }
                line.Append(f,Cm(b.Position.X),Cm(b.Position.Y));
            }
        }
        foreach(byte command in tape){
            if(command>=128){
                CheckWave();
                Check(g.State==Phase.Choice,"Choice expected at "+g.Frame+" actual "+g.State);
                int k=command-128;
                int[] selection=g.Choices.ToArray();
                choices.Add(new{n=g.Wave,f=g.Frame,k,options=selection});
                Check(g.Choose(k),"Choice unavailable at "+g.Frame);
            }else{
                Check(g.State==Phase.Active&&command<=16,"Active expected at "+g.Frame+" actual "+g.State);
                Sample();g.Step(inputs[command]);
            }
        }
        Sample();active?.End(g);
        Check(Outcome(g)==l.expected,Outcome(g)+" != "+l.expected);
        Check(units.Count>0&&units.Where(a=>a.side==0).Sum(a=>a.seq.Count/4)==g.Frame+1,"Hero frame coverage");
        Check(events.Count>0,"Missing intervals");
        // Resolve even skipped / unreached definitions with a separate instance that never touches the recorded route.
        if(defs.Any(d=>d==null)){
            var preview=new LocalChapter(tables,Map(l.layout),l.id,seed,roomFile:Map,hard:l.hard,challenge:l.challenge);
            for(int i=0;i<defs.Length;i++){
                if(defs[i]!=null)continue;
                preview.StartWave(i);GeoFor(preview);
                defs[i]=new Definition(preview);
            }
        }
        foreach(var a in units)a.distance=Math.Round(a.distance,2);
        var enemy=units.Where(a=>a.side==2).ToArray();
        var members=units.Where(a=>a.side==1).ToArray();
        var info=new {
            l.slug,l.mode,l.title,l.id,l.type,l.layout,seed,l.waves,chapterType=ch.Mode,
            profile=profile??(equip?new int[]{10100,73101,1,75,300,1,50000,20101}:[]),
            outcome=g.State.ToString(),frames=g.Frame,kills=g.Kills,damage=g.TotalDamage,
            health=g.Hero.Unit.Health,hero=g.PlayerHeroId,weapon=g.PlayerWeaponId,
            maxhp=g.Hero.Unit.MaximumHealth,skills=g.Skills.ToArray(),gold=g.Gold,
            clock=l.challenge?.TimeLimit??0,alternate=l.challenge?.UsesAlternativeWaves??false,
            mapId=l.challenge?.MatchMap?.id??0,party=g.PartyBattle,football=g.Football,brawl=g.Brawl,
            timed=ch.Mode==2,opponent=ch.Opponent,bossOnly=l.challenge?.Boss??false,
            spectating=g.Spectating,rush=g.PumpkinRush,finalBoss=l.challenge?.FinalBoss??0,
            loops=ch.SurvivalLoops,peak,peakAt,ally=members.Length,foes=enemy.Length,
            moved=enemy.Count(a=>a.first>=0),boss=enemy.Count(a=>a.boss==1),choices=choices.Count,
            geometry=mapsSeen.Keys.ToArray(),layouts=defs.Select(s=>s.layout).Where(s=>!string.IsNullOrEmpty(s)).Distinct().ToArray(),
            monsters=enemy.Select(a=>a.unit).Concat(defs.SelectMany(d=>d.ids)).Distinct().ToArray(),
            seen=events.Select(e=>e.n).Distinct().Count(),stopped=g.Wave,
            blocked=mapsSeen.Values.Sum(m=>m.stones.Length+m.blocks.Length+m.water.Length),
            samples=units.Sum(a=>a.seq.Count/4),points=bullets.Sum(b=>b.seq.Count/2)
        };
        var data=new{info,defs,events,maps=mapsSeen,units,bullets,warnings,areas,results,choices,score,objectives,ball,match};
        Gzip(l.Pack,data);
        File.WriteAllText(l.Note,JsonSerializer.Serialize(info,options));
    }
}
