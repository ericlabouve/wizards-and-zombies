// Local presentation memory only. Driven by distance and transmitted hits,
// never by a new random number or a write into the simulation.
struct FReliquaryMotion{
    struct Bob{
        float x=0,v=0;
        void settle(float goal,float hz,float dt){
            const float a=hz*6.2831853f;
            const float k=std::exp(-a*dt);
            const float error=x-goal,speed=v+a*error;
            x=goal+(error+speed*dt)*k;
            v=(v-a*speed*dt)*k;
        }
    };
    Bob tail,flap,tip,twist,pendant;
    struct Sweep{Bob drag,shear;};
    Sweep hair[2];
    Night::V previous{};
    float last=-1,yaw=0,turn=0,pace=0,drive=0,slide=0,phase=0;
    float lean=0,hit=0,kick=0,angle=0,priorHurt=0;
    int kind=0;
    static float difference(float a,float b){
        return std::remainder(a-b,360.f);
    }
    void tick(int body,int id,float now,Night::V point,float heading,float intent,float hurt,
              float shove=0,float wind=0,float cast=0){
        const bool dog=body==3,guard=body==4;
        const float dt=now-last;
        const auto delta=point-previous;
        const float d=delta.length();
        if(kind!=body||last<0||dt<0||dt>.25f||d>1.51f){
            *this={};
            yaw=heading;kind=body;previous=point;last=now;
            phase=std::fmod(id*.381966f,1.f);
            return;
        }
        if(dt<=0)return;
        previous=point;last=now;
        const float cap=(dog?465:guard?238:335)*dt;
        const float twistGoal=difference(heading,yaw);
        const float turnStep=Night::clamp(twistGoal*(1-std::exp(-19*dt)),-cap,cap);
        yaw=std::remainder(yaw+turnStep,360.f);
        const float radians=yaw*.01745329252f;
        const float follow=1-std::exp(-dt*11);
        turn+=(Night::clamp(turnStep/cap,-1,1)-turn)*follow;
        const float normal=dog?3.15f:guard?1.05f:2.38f;
        const float velocity=Night::low(d/dt,normal*3.9f);
        const auto dir=delta.unit();
        if(d>.00001f){
            const float approach=1-std::exp(-Night::high(dt,d/normal)*15);
            const float forward=std::sin(radians)*dir.x-std::cos(radians)*dir.z;
            const float side=std::cos(radians)*dir.x+std::sin(radians)*dir.z;
            drive+=(forward-drive)*approach;slide+=(side-slide)*approach;
        }
        const float wanted=shove>0?0:Night::clamp(velocity/normal,0,2.22f);
        const float old=pace;
        pace=Night::clamp(old+(wanted-old)*follow,0,1.21f);
        lean+=(Night::clamp(.1f*(pace-old)/dt,-1,1)-lean)*follow;
        const float gait=Night::low(1,pace*1.6f+Night::absVal(turn)*.6f)*Night::clamp(intent*1.5f+.28f,0,1);
        // Filtered travel remains smooth at relay cadence. Pace eases down
        // after a halt, and shoves never trigger backwards sprint cycles.
        phase=std::fmod(phase+dt*((shove>0?0:pace)*(dog?2.54f:guard?.89f:1.71f)+.62f*Night::absVal(turn)),1.f);
        if(hurt>priorHurt+.001f){
            kick=Night::low(5.2f,kick+3.85f);
            angle=-angle;
            if(!angle)angle=id%2?-1.f:1.f;
        }
        priorHurt=hurt;
        // A short spring recoil overshoots past the resting pose.
        const float damp=std::exp(-13.f*dt),omega=20;
        const float c=std::cos(omega*dt),s=std::sin(omega*dt);
        const float u=(kick+13*hit)/omega;
        const float nextHit=(hit*c+u*s)*damp;
        kick=(u*c-hit*s)*omega*damp-13*nextHit;
        hit=nextHit;
        const float impact=Night::clamp(hit*10,-.43f,1);
        tail.settle(-turn*19-slide*gait*8+impact*angle*8,2.8f,dt);
        flap.settle(-wind*16-10*pace-lean*7+impact*12-cast*6,2.36f,dt);
        tip.settle(flap.x-4*pace-7*lean,1.89f,dt);
        twist.settle(tail.x*1.4f+8*angle*impact,1.65f,dt);
        pendant.settle(-turn*23-lean*8+angle*impact*18,1.8f,dt);
        // Temple curls part under acceleration and slide out on the
        // leeward side of a turn. Independent lag keeps them from
        // travelling as one mass on mount-up and the boxing recoil.
        if(body<3)for(int k=0;k<2;k++){
            const float sign=k?1.f:-1.f;
            const float pull=-7.f*wind-3.f*pace*drive-2.f*lean-2.f*cast+4.f*impact;
            const float wing=sign*(1.8f*wind+1.6f*Night::absVal(turn)+impact*.95f);
            hair[k].drag.settle(Night::clamp(pull+sign*turn*1.92f,-11.f,6.f),k?2.84f:3.11f,dt);
            hair[k].shear.settle(Night::clamp(wing+turn*2.77f+tail.x*.09f+impact*angle*2.34f,-6.f,6.f),k?2.38f:2.64f,dt);
        }
    }
    struct Plant{float offset,up,roll;};
    Plant plant(float bias,float length,float height)const{
        const float cycle=std::fmod(phase+bias,1.f);
        // Feet travel backwards at exactly the creature's running speed
        // while grounded, then recover in a soft arc and roll toward the toe.
        constexpr float grounded=.54f;
        if(cycle<grounded)return {(grounded*.5f-cycle)*length,0,0};
        const float f=(cycle-grounded)/(1-grounded);
        const float ease=f*f*(3-2*f);
        const float arc=std::sin(f*3.14159265f);
        return {(ease-.5f)*grounded*length,arc*arc*height,-19*std::sin(f*6.2831853f)};
    }
};
