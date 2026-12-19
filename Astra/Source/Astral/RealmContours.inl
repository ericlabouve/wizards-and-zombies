// Metre-space attack cues shared by the Unreal renderer and the standalone
// contact tests. Every outer sample passes the actual damage predicate.
// Rebuild on a wind-up, aim change or door purchase, never on the camera tick.
struct FMarkedArea {
    using S=Night::Simulation;
    using Point=Night::V;
    enum Shape { Unset, Bite, Tail, Claw, Bough, Rake };
    static constexpr int Steps=48;
    Point Origin{},Aim{},Center{},Outer[Steps+1]{};
    int Open=-1,Map=-1;
    Shape Type=Unset;
    float Radius=0;

    template<class Inside>
    static Point Limit(Point from,Point to,Inside inside){
        if(inside(to))return to;
        // A clipped boundary needs centimetre resolution at the longest
        // tail radius. Stay just inside the strict inequality on hoof tips.
        for(int j=0;j<10;j++){
            const auto test=(from+to)*.5f;
            if(inside(test))from=test;else to=test;
        }
        return from;
    }
    void Update(const S& game,Shape shape,int tree=0){
        const auto& dragon=game.dragon;
        const auto& keeper=game.trees[tree];
        const bool grove=shape==Bough||shape==Rake;
        const auto p=grove?keeper.p:dragon.p;
        const auto aim=grove?(shape==Rake?keeper.aim:keeper.dir):dragon.aim;
        const float radius=shape==Bite?game.biteRadius():shape==Tail?S::TailRadius:shape==Claw?
            game.clawRadius():shape==Rake?S::RakeRadius:S::boughRadius(tree==3);
        if(Type==shape&&Open==game.opened&&Map==game.map&&Radius==radius&&
           Origin.x==p.x&&Origin.z==p.z&&Aim.x==aim.x&&Aim.z==aim.z)return;
        Origin=p;Aim=aim;Open=game.opened;Type=shape;Radius=radius;Map=game.map;
        Center=shape==Rake?aim:p;
        auto inside=[&](Point test){
            switch(shape){
                case Bite:return game.inDragonBite(test);
                case Tail:return game.inDragonTail(test);
                case Claw:return game.inDragonClaw(test);
                default:return game.inKeeperBlow(keeper,tree==3,test);
            }
        };
        Point dir{1,0};
        for(int i=0;i<Steps;i++){
            Outer[i]=Limit(Center,Center+dir*radius,inside);
            dir={dir.x*.991444861f-dir.z*.130526192f,dir.z*.991444861f+dir.x*.130526192f};
        }
        Outer[Steps]=Outer[0];
    }
};

struct FFireLane {
    using Point=Night::V;
    static constexpr int Steps=28;
    Point Mouth{},Aim{},Middle[Steps+1]{},Sides[2][Steps+1]{};
    float Length=-1,Scale=0;
    int Open=-1,Map=-1;
    void Update(const Night::Simulation& game){
        const auto& d=game.dragon;
        const auto mouth=game.fireMouth();
        if(Length==d.breathLength&&Scale==d.scale&&Open==game.opened&&Map==game.map&&
           Mouth.x==mouth.x&&Mouth.z==mouth.z&&Aim.x==d.aim.x&&Aim.z==d.aim.z)return;
        Mouth=mouth;Aim=d.aim;Length=d.breathLength;Scale=d.scale;Open=game.opened;Map=game.map;
        const auto inside=[&](Point point){return game.inFire(point);};
        const Point cross{-Aim.z,Aim.x};
        const float lip=Night::Simulation::FireFringe;
        for(int j=0;j<=Steps;j++){
            const float along=(Length+2*lip)*(float(j)/Steps)-lip;
            const Point mid=FMarkedArea::Limit(Mouth,Mouth+Aim*along,inside);
            Middle[j]=mid;
            const float w=game.fireHalfWidth((mid-Mouth).dot(Aim));
            for(int i=0;i<2;i++)Sides[i][j]=FMarkedArea::Limit(mid,mid+cross*(i?w:-w),inside);
        }
    }
    Point At(float t,float side)const{
        const float index=Night::clamp(t,0,1)*Steps;
        const int j=index>=Steps?Steps-1:int(index);
        const float frac=index-j;
        const auto edge=Sides[side>=0?1:0];
        const auto a=Middle[j]+(edge[j]-Middle[j])*Night::absVal(side);
        const auto b=Middle[j+1]+(edge[j+1]-Middle[j+1])*Night::absVal(side);
        return a+(b-a)*frac;
    }
};
