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
    static float gain(const Night::Stormflight& sky){
        float sum=0;
        int alive=0;
        for(int i=0;i<sky.count;i++)if(sky.players[i].hp>0){
            sum+=sky.players[i].speed;
            ++alive;
        }
        return alive?sum/alive+sky.target.penalty-Night::Stormflight::ChaseSpeed:0.f;
    }
    static bool inCloudPath(const Night::Stormflight& sky,int i){
        const auto& p=sky.players[i];
        if(p.hp<=0)return false;
        for(const auto& c:sky.clouds){
            if(!c.active||c.d<0||c.d>p.speed*.86f)continue;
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
