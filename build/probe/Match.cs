using LocalModels.Bean;
using HotFix.BattleLogic;
using static HotFix.BattleLogic.LocalBattle;
using Photon.Deterministic;
using System.Text.Json.Serialization;

static partial class Probe {
    sealed class DropPath {
        public int item,at,until,amount,x,z;
        public List<int[]> changes=new();
        [JsonIgnore] public int px,pz;
    }
    sealed class MatchLog {
        public int size,players;
        public bool squad,draw;
        public int[][] deposits;
        public List<int[]> state=new();
        public List<DropPath> drops=new();
        readonly Dictionary<MatchDrop,DropPath> seen=new(ReferenceEqualityComparer.Instance);
        public MatchLog(LocalBattle g){
            var mode=g.Chapter.Challenge;
            players=mode.MatchPlayers;
            size=mode.CampSize;
            squad=g.SquadMatch;
            deposits=g.DepositPoints.Select(v=>new[]{Cm(v.X),Cm(v.Y)}).ToArray();
        }
        void Changes(int[] row){
            if(state.Count==0||!state[^1].AsSpan(1).SequenceEqual(row.AsSpan(1)))state.Add(row);
        }
        public void Append(LocalBattle g){
            var f=g.Frame;
            if(g.Football){
                draw=g.FootballDraw;
                Changes([f,g.PlayerRounds,g.OpponentRounds,g.FootballTime,g.GoldenGoal?1:0,g.KickOffSeconds,
                    g.BallHolderSlot,g.KickCount(0),g.TackleCount(0),g.PossessionSeconds(0)]);
                return;
            }
            if(!g.Brawl)return;
            var camps=Enumerable.Range(0,g.MatchCount).Select(g.MatchCamp).Distinct().Order().ToArray();
            Changes(new[]{f,g.MatchRank(0),g.MatchCarry(0),g.MatchScore(0),g.MatchKills(0),g.MatchDeaths(0),g.RespawnSeconds(0),g.VictoryCamp,g.VictorySeconds}
                .Concat(camps.Select(g.TeamPoints)).ToArray());
            foreach(var item in g.MatchDrops){
                int x=Cm(item.Position.X),z=Cm(item.Position.Y);
                if(!seen.TryGetValue(item,out var row)||row.until!=f-1){
                    row=new DropPath{item=item.ItemId,amount=item.Amount,at=f,x=x,z=z,px=x,pz=z};
                    seen[item]=row;drops.Add(row);
                }
                row.until=f;
                if(x!=row.px||z!=row.pz){
                    row.changes.Add([f,x,z]);row.px=x;row.pz=z;
                }
            }
        }
    }
}
