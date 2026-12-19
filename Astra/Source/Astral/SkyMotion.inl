// Every seat samples the same wingbeat on a given relay tick. Integrating
// airspeed by distance avoids discontinuities on drifts, boosts or reconnects.
// Pure presentation math, with no effect on target, hazard or rider positions.
struct FStormMotion {
    using Race=Night::Stormflight;
    struct Beat {
        float phase=0,stride=0,wind=0,drive=0,pressure=0,surge=0,slip=0;
        float lift=0,pitch=0,yaw=0,roll=0,stagger=0;
    };
    struct FlightPlane {
        float sweep=0,tilt=0,pitch=0,wrist=0,fan=0,feather=0;
    };
    static float ease(float lo,float hi,float x){
        const float t=Night::clamp((x-lo)/(hi-lo),0,1);
        return t*t*(3-2*t);
    }
    struct Seat {
        float seated=1,walk=0,bob=0,lean=0,turn=0,cast=0,forward=0,across=0;
    };
    static Seat board(const Race& sky,int index){
        const float t=sky.age-index*.113f;
        Seat seat;
        if(sky.stage==Race::Portal){
            const float run=ease(2.27f,3.96f,t);
            seat.seated=0;
            seat.cast=ease(.25f,1.6f,t)*(1-ease(1.85f,2.54f,t));
            seat.walk=std::sin(run*21.991f)*ease(0,.135f,run)*(1-ease(.91f,1.f,run));
            seat.forward=4.24f*run;
            seat.lean=seat.cast*4.f-std::fabs(seat.walk)*9.f;
            seat.bob=.043f*std::fabs(seat.walk);
        }else if(sky.stage==Race::Summit){
            const float walk=ease(.06f,1.71f,t);
            const float rise=ease(6.27f,7.15f,t);
            const float launch=std::sin(3.14159f*rise);
            seat.walk=std::sin(walk*18.85f)*ease(0,.12f,walk)*(1-ease(.87f,1.f,walk));
            seat.seated=rise;
            seat.bob=.041f*std::fabs(seat.walk)+.279f*launch;
            seat.lean=-std::fabs(seat.walk)*6.f-17.f*launch;
            seat.turn=ease(5.71f,6.24f,t)*(1-ease(6.37f,7.09f,t))*37;
            seat.forward=-3.51f*(1-walk);
            seat.across=-1.18f*(1-rise);
        }
        return seat;
    }
    static float weather(const Race& sky){
        switch(sky.stage){
            case Race::Race:return .72f*(1-ease(0.f,Race::StartingGap,sky.gap));
            case Race::Aster:return .72f;
            case Race::Summon:return .72f+.28f*ease(.17f,3.92f,sky.age);
            case Race::Dragon:return 1.f;
            case Race::Lost:return sky.target.maxHp>Race::Target{}.maxHp?1.f:.72f*(1-ease(0.f,Race::StartingGap,sky.gap));
            case Race::Crash:return 1-ease(1.8f,8.1f,sky.age);
            default:return 0.f;
        }
    }
    struct Invocation {
        float cast=0,open=0,depart=0,pass=0,reach=0,roar=0;
    };
    // The voice and wingbeats have fixed cues. The tear must precede the
    // nose, the shoulder must clear it before the bank and the roar peaks
    // on the third second. No retained particles on skips or late joins.
    static Invocation call(float t){
        Invocation v;
        v.cast=ease(.075f,.74f,t)*(1-ease(1.34f,2.18f,t));
        v.open=ease(.38f,1.59f,t)*(1-ease(2.62f,4.21f,t));
        v.depart=ease(1.65f,4.32f,t);
        v.pass=ease(1.17f,3.6f,t);
        v.reach=ease(1.27f,2.73f,t);
        v.roar=ease(2.5f,2.95f,t)*(1-ease(3.11f,3.75f,t));
        return v;
    }
    static Beat sample(const Race& race,int seat,bool reduced){
        const auto& p=race.players[seat];
        const float amount=reduced?.29f:1.f;
        const bool launch=race.stage==Race::Summit;
        const bool summon=race.stage==Race::Summon;
        const bool landed=race.stage==Race::Portal||race.stage==Race::Crash||race.stage==Race::Victory;
        const float air=landed?0.f:launch?ease(7.5f,10.f,race.age):1.f;
        const float t=launch?race.age-10:race.stage==Race::Portal?race.age-14.42f:
            race.time+(summon||race.stage==Race::Lost?race.age:race.stage==Race::Dragon?4.5f:
                race.stage==Race::Crash?4.5f+race.age:0.f);
        Beat b;
        b.phase=5.07f*t+.021f*race.distance+seat*1.47f;
        b.stride=5.65f*t+.053f*race.distance+seat*1.37f;
        b.wind=air;b.drive=ease(21.f,53.f,p.speed)*air;
        b.pressure=air*ease(.01f,.95f,p.drift);
        b.surge=air*ease(0.f,.22f,p.turbo);
        b.slip=Night::clamp(p.vx/14.f,-1,1);
        const float bank=Night::clamp(p.bank,-1,1);
        const float gallop=std::sin(b.phase-.93f)-.19f*std::sin(b.phase*2-.76f);
        b.lift=air*amount*(.097f*gallop+.042f*b.surge);
        const float impact=ease(.31f,.66f,p.hit);
        b.pitch=air*amount*(p.vy*.96f+2.47f*std::sin(b.phase)-1.87f*b.surge+impact*6.3f);
        b.yaw=air*amount*(p.vx*.63f+bank*8.6f*b.pressure);
        b.roll=air*amount*(bank*(25.f+4.15f*b.pressure)+1.87f*std::sin(b.phase*2.34f)*impact);
        // Stagger parallel riders fore/aft without altering apparent lane or
        // altitude. The ordering is stable even when all four cross together.
        if(race.flying()&&p.hp>0){
            for(int j=0;j<race.count;j++){
                const auto& other=race.players[j];
                if(j==seat||other.hp<=0)continue;
                const float dx=other.x-p.x,dy=other.y-p.y;
                const float crowd=1-ease(.30f,2.15f,std::sqrt(dx*dx+dy*dy));
                b.stagger+=(j<seat?1.12f:-1.12f)*crowd;
            }
        }
        return b;
    }
    static FlightPlane wing(float beat,float side,float air,float bank,float tuck,float surge,bool reduced){
        FlightPlane plane;
        const float stroke=std::sin(beat)-.16f*std::sin(2*beat+.35f);
        const float rising=.5f+.5f*std::cos(beat-.06f);
        const float amplitude=(reduced?.58f:1.f)*(1-.33f*surge);
        const float flap=air*(5+24*amplitude*stroke)-(1-air)*8;
        // Primaries flatten for the power stroke and slice back on recovery.
        // Fold the elbow on the upstroke, with the wrist trailing the shoulder.
        plane.sweep=side*(71*(1-air)+air*(6*amplitude*rising+12*surge)+56*tuck);
        plane.pitch=10-12*air+air*amplitude*(4.1f*rising-1.3f);
        plane.tilt=-side*(flap*(1-.6f*tuck)+29*tuck)-4*bank;
        plane.wrist=side*air*amplitude*(11.3f*std::cos(beat-.24f)+7.8f*rising);
        plane.fan=side*(11*(1-air)+air*(16*amplitude*rising+9*surge)+5*tuck);
        plane.feather=air*amplitude*(8.2f*rising+4.f*std::sin(beat-.61f));
        return plane;
    }
};
