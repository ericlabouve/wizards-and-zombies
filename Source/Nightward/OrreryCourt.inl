// The court inherits the guardian's targeting slot, loot and XP milestones.
// Every hazard is telegraphed from a locked
// origin, and samples the same wall mask as an ordinary spell.
    enum AstralMove { Still, Toll, Hammer, Undertow, Meridian, Starfall, Midnight, Sunbreak, Moonfall };
    struct Court {
        int move,serial,hits,marks;
        V mark[4];
        float reach,width,radius;
        V hand;
    } court;
    bool courtScene()const{return map==4&&(dragon.state==11||dragon.state==12);}
    void summonCourt(){
        court={};
        constexpr float size[]={1,1,1,1.38f,1.85f};
        dragon.scale=size[dragon.round-1];
        // The opening seal is accessible earlier than the old dragon gates.
        constexpr float life[]={1800,4200,9200,15750,24000};
        dragon.hp=dragon.maxHp=life[dragon.round-1];
    }
    void windCourtAttack(){
        auto& c=court;
        const int n=c.serial++;
        const int stage=dragon.round;
        if(stage==1)c.move=n%2?Hammer:Toll;
        else if(stage==2)c.move=n%3==2?Toll:Undertow;
        else if(stage==3)c.move=n%3==2?Starfall:n%3?Moonfall:Sunbreak;
        else if(stage==4)c.move=n%3==2?Starfall:Meridian;
        else{
            constexpr int attacks[]={Midnight,Starfall,Toll,Meridian,Hammer};
            c.move=attacks[n%5];
        }
        c.marks=c.hits=0;
        c.reach=stage==1?10.f:stage==2?15.f:19.f;
        c.radius=c.move==Hammer?3.f:2.25f;
        if(c.move==Sunbreak||c.move==Moonfall){
            // Frame the nearest wizard in the corona. The circle locks
            // before anyone starts moving, including in shared view.
            float r=(party[closestHuman(dragon.p)].p-dragon.p).length();
            c.radius=low(10,high(5,r+(c.move==Sunbreak?2.6f:-2.6f)));
            c.reach=18;
        }
        c.width=c.move==Undertow?1.8f:.8f;
        c.hand=dragon.aim=dragon.dir;
        if(c.move==Starfall||c.move==Hammer){
            // Stack marks, not damage. A co-op partner is never a multiplier.
            for(int k=0;k<localPlayers;k++){
                const int i=(closestHuman(dragon.p)+k)%localPlayers;
                if(party[i].hp<=0||!clear(dragon.p,party[i].p))continue;
                c.mark[c.marks++]=party[i].p;
                if(c.move==Hammer)break;
            }
        }
        if(c.move==Undertow)c.reach=fireLength(dragon.p,dragon.aim);
        dragonPhase(4,c.move==Sunbreak||c.move==Moonfall?2.2f:stage==5&&c.move!=Hammer?1.12f:1.52f);
        emit(DragonInhale,0,dragon.p,dragon.aim,dragon.duration,map);
    }
    bool courtContact(int who,float before)const{
        const auto& c=court;
        const V p=party[who].p;
        const V delta=p-dragon.p;
        const float dist=delta.length();
        if(!clear(dragon.p,p,.02f))return false;
        if(c.move==Hammer||c.move==Starfall){
            for(int i=0;i<c.marks;i++)
                if((p-c.mark[i]).length()<=c.radius)return true;
            return false;
        }
        if(c.move==Sunbreak)return dist<=c.radius;
        if(c.move==Moonfall)return dist>=c.radius&&dist<=c.reach;
        if(dist>c.reach+.28f)return false;
        if(c.move==Toll){
            return dist>=before*c.reach-.24f&&dist<=dragon.phase*c.reach+.24f;
        }
        const float along=delta.dot(c.hand);
        const float side=absVal(delta.x*c.hand.z-delta.z*c.hand.x);
        if(c.move==Undertow)return along>-.25f&&side<c.width;
        // A brass resonator grounds the clock hands at midnight.
        if(resonatorAt(p)>=0)return false;
        if(c.move==Midnight)return side<c.width||absVal(along)<c.width;
        return along>=0&&side<c.width;
    }
    float courtRange()const{return dragon.round==1?8.4f:dragon.round==2?13.f:dragon.round==3?11.4f:16.f;}
    void tickCourt(float dt){
        auto& c=court;
        const int stage=dragon.round;
        if(dragon.state==3){
            const V prey=party[closestHuman(dragon.p)].p;
            const V to=prey-dragon.p;
            const float dist=to.length();
            if(dist>.01f)dragon.dir=to.unit();
            const bool visible=clear(dragon.p,prey,.04f);
            const float range=courtRange();
            const bool nearCrest=orrery.time>-.45f&&tideFront()<24.f;
            if(dragon.phase>=1&&visible&&dist<range&&(!nearCrest||stage>=4)){
                windCourtAttack();return;
            }
            dragon.walkSpeed=0;
            if(!visible||dist>3.2f*dragon.scale){
                const V path=dragonWaypoint(prey,2.9f)-dragon.p;
                const float stride=low(path.length(),dt*(stage==1?2.65f:stage==2?5.3f:4.4f));
                const V next=dragon.p+path.unit()*stride;
                if(stride>.0001f&&clear(dragon.p,next,.45f)){
                    dragon.p=next;dragon.dir=path.unit();
                    dragon.walked+=stride;dragon.walkSpeed=stride/dt;
                }
            }
        }else if(dragon.state==4){
            if(dragon.phase<1)return;
            const float duration[]={0,1.35f,.38f,.45f,1.9f,.55f,2.3f,.62f,.62f};
            dragonPhase(5,duration[c.move]);
            emit(DragonBreath,0,dragon.p,dragon.aim,dragon.duration,map);
        }else if(dragon.state==5){
            const float t=dragon.phase;
            if(c.move==Meridian||c.move==Midnight){
                // Sweep a quarter turn without platform-specific trig.
                const V dir=dragon.aim;
                const V normal={dir.z,-dir.x};
                c.hand=(dir*(1-t)+normal*(t*(c.serial%2?1.f:-1.f))).unit();
            }
            for(int i=0;i<partySize();i++){
                if(party[i].hp<=0||(c.hits&(1<<i)))continue;
                if(!courtContact(i,high(0,t-dt/dragon.duration)))continue;
                c.hits|=1<<i;
                if(c.move==Toll&&i<localPlayers&&player(i).jumpHeight>=.2f)continue;
                const float amount=stage==1?24.f:stage==2?36.f:stage==3?54.f:stage==4?76.f:112.f;
                wound(i,dragon.p,amount);
                // Reflect can start a departure or death even on the last
                // frame of a sweep. Preserve that transition and its XP.
                if(dragon.state!=5)return;
            }
            if(t>=1)dragonPhase(3,stage==5?.75f:stage==4?1.f:1.5f);
        }else if(dragon.phase>=1)dragonPhase(3,.6f);
    }
    void courtSnapshot(float* out)const{
        if(map!=4){out[0]=0;return;}
        const auto& c=court;
        out[0]=1;out[1]=c.move;out[2]=c.serial;out[3]=c.hits;out[4]=c.marks;
        out[5]=c.reach;out[6]=c.width;out[7]=c.radius;
        out[8]=c.hand.x;out[9]=c.hand.z;
        for(int i=0;i<4;i++){out[10+i*2]=c.mark[i].x;out[11+i*2]=c.mark[i].z;}
    }
