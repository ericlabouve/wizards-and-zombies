// Unscaled track-space projection for one TV. The camera can back away when
// the riders separate without tightening their collision or steering limits.
struct FSharedFlight{
    float lateral=0,height=0,range=0,turn=0;
    static constexpr float Field=86.f;
    static constexpr float Drop=.176f;
    static constexpr float TargetDistance=18.f;
    static FSharedFlight frame(const Night::Stormflight& sky,float aspect){
        // A fallen rider no longer holds the other one at wide framing.
        // The transition back to a pair occurs during the next battle intro.
        const auto& a=sky.players[sky.players[0].hp>0?0:1];
        const auto& b=sky.players[sky.players[1].hp>0?1:0];
        FSharedFlight out;
        // Keep the horizon still through sudden bank reversals and give
        // both steeds a little extra space outside the wingtips.
        out.lateral=(a.x+b.x)*.43f;
        out.height=(a.y+b.y)*.5f+2.f;
        out.turn=Night::clamp(sky.pathX(TargetDistance)/48.f,-.102f,.102f);
        const float dx=Night::high(Night::absVal(a.x-out.lateral),Night::absVal(b.x-out.lateral));
        const float dy=Night::absVal(a.y-b.y)*.5f;
        const float wide=(dx+1.62f)*1.39f;
        const float tall=(dy+2.42f)*Night::clamp(aspect,1.1f,3.6f)*1.67f;
        out.range=Night::high(10.4f,Night::high(wide,tall));
        return out;
    }
    void follow(const FSharedFlight& desired,float dt){
        if(range<=0){*this=desired;return;}
        const float blend=1.f-std::exp(-dt*9.f);
        lateral+=(desired.lateral-lateral)*blend;
        height+=(desired.height-height)*blend;
        turn+=(desired.turn-turn)*blend;
        // Ease back in after a dive. Expansion always wins when either rider
        // might otherwise disappear below the bottom edge of a wide TV.
        range=Night::high(desired.range,range+(desired.range-range)*(1.f-std::exp(-dt*1.8f)));
    }
    // A defeated rider watches the next living seat until the next battle
    // revives their wizard. Seat ownership and the relay inputs never change.
    static int watch(const Night::Stormflight& sky,int seat){
        if(!sky.flying())return seat;
        for(int step=0;step<sky.count;step++){
            const int at=(seat+step)%sky.count;
            if(sky.players[at].hp>0)return at;
        }
        return seat;
    }
    static float speed(const Night::Stormflight& sky){
        float sum=0;
        int alive=0;
        for(int i=0;i<sky.count;i++)if(sky.players[i].hp>0){
            sum+=sky.players[i].speed;
            ++alive;
        }
        return alive?sum/alive:0.f;
    }
    static float gain(const Night::Stormflight& sky){
        const float travel=speed(sky);
        return travel>0?travel+sky.target.penalty-Night::Stormflight::ChaseSpeed:0.f;
    }
    static bool inCloudPath(const Night::Stormflight& sky,int i){
        const auto& p=sky.players[i];
        if(p.hp<=0)return false;
        const float limit=speed(sky)*.86f;
        for(const auto& c:sky.clouds){
            if(!c.active||c.d<0||c.d>limit)continue;
            const float x=p.x-c.x,y=p.y+1.5f-c.y;
            if(x*x+y*y<(c.r+.62f)*(c.r+.62f))return true;
        }
        return false;
    }
    static bool danger(const Night::Stormflight& sky,int i){
        const auto& rider=sky.players[i];
        for(const auto& b:sky.bolts)if(b.active){
            const float x=rider.x-b.aimX,y=rider.y+1.5f-b.aimY;
            if(x*x+y*y<(b.r+.75f)*(b.r+.75f))return true;
        }
        return false;
    }
    struct Alert{
        enum Direction {Quiet,Left,Right,Climb,Dive,Guard,Avoid};
        Direction advice=Quiet;
        float seconds=0;
        bool cloud=false;
    };
    // Decide at the same target plane used by hazards(). Head for the
    // nearest gap shared by all simultaneous strikes. Do not steer for the
    // player or suggest dodging into a wall when a rail blocks the exit.
    static Alert warning(const Night::Stormflight& sky,int seat){
        const auto& p=sky.players[seat];
        if(p.hp<=0)return {};
        const float pace=speed(sky);
        struct Threat{float x,y,r,t;bool cloud;};
        Threat risks[16];
        int count=0,urgent=-1;
        auto add=[&](Threat risk){
            if(risk.t<p.guard||risk.t<p.hit)return;
            const float dx=risk.x-p.x,dy=risk.y-p.y;
            risks[count]=risk;
            if(dx*dx+dy*dy<risk.r*risk.r&&(urgent<0||risk.t<risks[urgent].t))urgent=count;
            ++count;
        };
        for(const auto& b:sky.bolts)if(b.active)
            add({b.aimX,b.aimY-1.5f,b.r+.75f,b.warning+b.d/(b.fire?46.f:77.f),false});
        if(pace>0)for(const auto& c:sky.clouds)if(c.active&&c.d>=0&&c.d<=pace*.86f)
            add({c.x,c.y-1.5f,c.r+.62f,c.d/pace,true});
        if(urgent<0)return {};
        Alert out={Alert::Avoid,risks[urgent].t,risks[urgent].cloud};
        const auto ward=!p.cooldown[1]&&p.mana>=Night::spellManaCost(1);
        float soonest=10;
        struct Route{int dx,dy;Alert::Direction advice;};
        constexpr Route paths[]={{-1,0,Alert::Left},{1,0,Alert::Right},{0,-1,Alert::Dive},{0,1,Alert::Climb}};
        for(const auto path:paths){
            for(int j=1;j<=31;j++){
                const float distance=.25f*j;
                const float x=p.x+path.dx*distance,y=p.y+path.dy*distance;
                if(x<-9.4f||x>9.4f||y<0||y>8)break;
                bool clear=true;
                for(int k=0;k<count;k++){
                    const auto& r=risks[k];
                    if(std::fabs(r.t-out.seconds)>.32f)continue;
                    const float dx=x-r.x,dy=y-r.y;
                    if(dx*dx+dy*dy<(r.r+.24f)*(r.r+.24f)){clear=false;break;}
                }
                if(!clear)continue;
                const float velocity=p.vx*path.dx+p.vy*path.dy;
                const float wind=path.dx*sky.turn*5.f;
                const float latency=Night::clamp(.127f-.013f*velocity,0,.3f);
                const float arrival=distance/(path.dy?8.f:12.f-wind)+latency+
                    Night::high(0,std::fabs(x)-8.2f)*.12f;
                if(arrival<soonest){soonest=arrival;out.advice=path.advice;}
                break;
            }
        }
        if(ward&&out.seconds<1.31f&&soonest>out.seconds+.075f)out.advice=Alert::Guard;
        return out;
    }
    static int alignX(const Night::Stormflight& sky,int i){
        const float dx=sky.target.x-sky.players[i].x;
        const float margin=sky.stage==Night::Stormflight::Race?5.f:sky.stage==Night::Stormflight::Dragon?8.f:6.f;
        return dx>margin?1:dx<-margin?-1:0;
    }
    static int alignY(const Night::Stormflight& sky,int i){
        const float dy=sky.target.y-sky.players[i].y;
        const float margin=sky.stage==Night::Stormflight::Race?4.f:sky.stage==Night::Stormflight::Dragon?6.5f:5.f;
        return dy>margin?1:dy<-margin?-1:0;
    }
};
