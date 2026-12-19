// Local route over the simulation's exact inflated wall corners. Only the
// viewer needs a path, and no path or waypoint consumes gameplay RNG.
struct FGoldenTrail {
    V Point[26]{},End{};
    int Count=0,Gate=-1,Mask=-1,Depth=-1;
    float Next=0,Length=0;
    // Negative destinations never index seals. The stored "Gate" still
    // identifies the active route, including on the HUD and the pause chart.
    enum { LeaveCamp=-2, BeyondSeal=-3, CaveMouth=-4, SpeakToAster=-5 };
    static int StoryGoal(const Sim& S){
        if(!S.adventure||S.dialogue||S.won||S.over||S.training)return -1;
        if(S.meadowActive&&!S.meadowStarted)return S.meadowStage?BeyondSeal:LeaveCamp;
        if(S.awaitingRoom)return BeyondSeal;
        if(S.encounterLeft())return -1;
        if(S.meadowActive&&S.meadowStage==3)return CaveMouth;
        if(!S.meadowActive&&S.chapter==5&&S.dragon.state==1)return SpeakToAster;
        return -1;
    }
    static V StoryEnd(const Sim& S,int goal){
        if(goal==LeaveCamp)return {-13.f,Night::meadowSafeLine-2.f};
        if(goal==CaveMouth)return Night::meadowEntrance;
        if(goal==SpeakToAster)return S.dragon.p;
        if(goal==BeyondSeal){
            const int region=(S.meadowActive?S.meadowStage:S.chapter)-1;
            if(region>=0&&region<S.arena().roomCount){
                const auto& aperture=S.arena().seals[region].holes[0];
                const auto& room=S.arena().regions[region];
                const V direction=aperture.vertical?V{room.x-aperture.x,0}:V{0,room.z-aperture.z};
                return V{aperture.x,aperture.z}+direction.unit()*2.8f;
            }
        }
        return {};
    }
    bool StoryRoute(const Sim& S)const{
        return Gate<-1&&Count>1&&S.opened==Mask&&Gate==StoryGoal(S);
    }
    // A closed dragon chamber can be several purchases away. Relax both
    // directions of each seal, treating the starting court as a free node.
    static int NextSeal(const Sim& S,int Goal){
        const auto& Map=S.arena();
        const int start=Map.roomCount;
        if(Goal<0||Goal>=start||(S.opened&(1<<Goal)))return -1;
        int cost[7],first[7];
        for(int i=0;i<=start;i++){
            cost[i]=(i==start||(S.opened&(1<<i)))?0:100000;
            first[i]=-1;
        }
        for(int pass=0;pass<start;pass++){
            bool changed=false;
            auto visit=[&](int from,int to){
                if(to==start||cost[to]==0)return;
                const int next=cost[from]+Map.seals[to].cost;
                if(next>=cost[to])return;
                cost[to]=next;
                first[to]=first[from]<0?to:first[from];
                changed=true;
            };
            for(int room=0;room<start;room++)for(int j=0;j<Map.seals[room].count;j++){
                const int from=Map.seals[room].holes[j].from;
                const int neighbor=from<0?start:from;
                visit(neighbor,room);visit(room,neighbor);
            }
            if(!changed)break;
        }
        return first[Goal];
    }
    void Find(const Sim& S,V StartAt,int Destination,float Radius=.41f){
        const auto& Map=S.arena();
        Length=10000;Count=0;
        // A* on the same buffered corners as the horde. pursue() only
        // returns a direction. Keep the actual bends to draw a safe path.
        // Use a slightly smaller clearance at exact wall-contact points.
        const float clearance=Radius-.001f;
        const int N=Map.count*4;
        struct Node{float Cost;int Parent;bool Closed;};
        Node nodes[Sim::CornerCapacity];
        auto trace=[&](V stop,V center){
            if(!S.clear(stop,stop,Radius)||!S.accessible(stop))return;
            if((stop-StartAt).length()>=Length)return;
            if(S.clear(StartAt,stop,clearance)){
                Length=(stop-StartAt).length();End=center;
                Point[0]=StartAt;Point[1]=stop;Count=2;return;
            }
            for(int i=0;i<N;++i){
                const V corner=S.corners[i];
                const bool usable=S.inBounds(corner)&&S.clear(corner,corner,Radius);
                nodes[i]={usable&&S.clear(StartAt,corner,clearance)?(StartAt-corner).length():Length,-1,!usable};
            }
            int last=-1;
            float best=Length;
            for(;;){
                int chosen=-1;float shortest=best;
                for(int i=0;i<N;++i){
                    if(nodes[i].Closed||nodes[i].Cost>=shortest)continue;
                    const float estimate=nodes[i].Cost+(S.corners[i]-stop).length();
                    if(estimate<shortest){shortest=estimate;chosen=i;}
                }
                if(chosen<0)break;
                const V pos=S.corners[chosen];
                if(S.clear(pos,stop,clearance)){last=chosen;best=shortest;break;}
                nodes[chosen].Closed=true;
                for(int i=0;i<N;++i){
                    if(nodes[i].Closed)continue;
                    const float cost=nodes[chosen].Cost+(pos-S.corners[i]).length();
                    if(cost>=nodes[i].Cost||!S.clear(pos,S.corners[i],clearance))continue;
                    nodes[i].Cost=cost;nodes[i].Parent=chosen;
                }
            }
            if(last<0)return;
            int bends=0;
            for(int i=last;i>=0;i=nodes[i].Parent)++bends;
            if(bends+2>int(sizeof(Point)/sizeof(Point[0])))return;
            Count=bends+2;Length=best;End=center;
            Point[0]=StartAt;Point[Count-1]=stop;
            for(int i=last;i>=0;i=nodes[i].Parent)Point[bends--]=S.corners[i];
        };
        if(Destination<0){
            if(Destination<-1&&Destination==StoryGoal(S)){
                const V stop=StoryEnd(S,Destination);
                trace(stop,stop);
            }
            return;
        }
        for(int r=0;r<Map.roomCount;++r)for(int j=0;j<Map.seals[r].count;++j){
            if(S.destination(r,j)!=Destination)continue;
            const auto& hole=Map.seals[r].holes[j];
            if(hole.from>=0&&!(S.opened&((1<<r)|(1<<hole.from))))continue;
            const V center{hole.x,hole.z};
            const V step=hole.vertical?V{1.24f,0}:V{0,1.24f};
            trace(center+step,center);trace(center-step,center);
        }
    }
};
