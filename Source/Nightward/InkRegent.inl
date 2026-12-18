// A heavy at the head of every fourth procession. The ruler commits to a
// single straight brushstroke. Bait it through the horde, then step aside.
    enum InkPhase { Scuttle, Inscribe, Sever, Unbound };
    struct {
        int procession,slot,phase;
        float elapsed,cooldown,length;
        V origin,line;
    } ink;
    int ivoryKeys[4];
    static constexpr float InkWidth=1.18f,InkRange=15,InkDraw=1.68f,InkCut=.52f,InkRest=2.1f;

    bool regent(const Actor& a)const{
        return ink.slot && &dead[ink.slot-1]==&a;
    }
    void appointRegent(Actor& a){
        if(regent(a))ink.slot=0;
        if(a.type!=2||ink.procession==wave||wave%4||!wave||pending/13!=(10+wave*5)/13)return;
        ink={};
        ink.procession=wave;ink.slot=int(&a-dead)+1;ink.cooldown=.72f;
        a.hp=a.maxHp*=2.65f;
        a.speed=high(2.25f,a.speed);
    }
    bool inkContact(V p)const{
        const auto v=p-ink.origin;
        const float along=v.dot(ink.line);
        return along>=0&&along<=ink.length&&absVal(v.x*ink.line.z-v.z*ink.line.x)<=InkWidth
            &&clear(ink.origin,p,.02f);
    }
    void cutInk(){
        for(int i=0;i<partySize();i++){
            const auto& a=party[i];
            if(a.hp>0&&inkContact(a.p))wound(i,ink.origin,low(75.f,24+2.5f*wave));
            if(dead[ink.slot-1].hp<=0)return;
        }
        for(auto& e:dead){
            if(e.hp<=0||e.entrySlot||e.pact||regent(e)||!inkContact(e.p))continue;
            e.stun=high(e.stun,1.6f);
            damage(e,e.maxHp*(e.type==2?.6f:1.f),false);
        }
    }
    void setInkPhase(int phase){
        ink.phase=phase;ink.elapsed=0;
    }
    void tickRegent(float dt){
        if(!ink.slot||over)return;
        Actor& a=dead[ink.slot-1];
        if(a.hp<=0||a.type!=2||a.pact==2){ink.slot=0;return;}
        if(a.entrySlot||a.pact||hordeFrozen()||hordeFleeing()){
            setInkPhase(Scuttle);ink.cooldown=.72f;return;
        }
        if(ink.phase==Scuttle){
            ink.cooldown=decay(ink.cooldown,dt*(1-a.slow));
            if(ink.cooldown>0||bellRest>0||a.stun>0||a.casting>0||a.mind.shoveLeft>0||bellNearTide(a.p))return;
            if(dragonTarget()&&(a.p-dragon.p).length()<13&&clear(a.p,dragon.p))return;
            float best=InkRange-2;
            int goal=-1;
            for(int i=0;i<localPlayers;i++){
                const float dist=(party[i].p-a.p).length();
                if(party[i].hp>0&&dist<best&&dist>.01f&&clear(a.p,party[i].p,.02f)){best=dist;goal=i;}
            }
            if(goal<0)return;
            ink.origin=a.p;
            ink.line=a.dir=(party[goal].p-a.p).unit();
            float far=InkRange;
            // Stop at the first obstacle. Aim locks at the start of the tell.
            for(int j=0;j<10;j++){
                const float at=(best+far)*.5f;
                if(clear(a.p,a.p+ink.line*at,.02f))best=at;else far=at;
            }
            ink.length=best;
            setInkPhase(Inscribe);
            bellRest=InkDraw+InkCut+1;
            a.attack=InkDraw+InkCut+InkRest+.45f;
            return;
        }
        ink.elapsed+=dt;
        if(ink.phase==Inscribe){
            if(a.stun>0||a.mind.shoveLeft>0||(a.p-ink.origin).length()>.12f){
                setInkPhase(Unbound);
            }else if(ink.elapsed>=InkDraw){
                setInkPhase(Sever);cutInk();
            }
        }else if(ink.phase==Sever&&ink.elapsed>=InkCut)setInkPhase(Unbound);
        else if(ink.phase==Unbound&&ink.elapsed>=InkRest){
            setInkPhase(Scuttle);ink.cooldown=2.8f;
        }
    }
    void snapshotRegent(float* out)const{
        for(int i=0;i<12;i++)out[i]=0;
        if(map!=4||training)return;
        out[11]=ink.procession;
        if(!ink.slot||dead[ink.slot-1].hp<=0)return;
        out[0]=ink.slot;out[1]=ink.phase;
        out[2]=ink.elapsed/(ink.phase==Inscribe?InkDraw:ink.phase==Sever?InkCut:InkRest);
        out[3]=ink.line.x;out[4]=ink.line.z;
        out[5]=ink.origin.x;out[6]=ink.origin.z;
        out[7]=ink.length;out[8]=InkWidth;out[9]=ink.cooldown;out[10]=InkDraw;
    }
