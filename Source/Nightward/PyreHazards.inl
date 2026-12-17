// Shared by local and network replay. Only simulation time advances the rocks.
    static constexpr V ventCenter{0,-2};
    static constexpr float craterRadius=5.2f;
    bool craterOpen;
    struct Boulder { V target; float age,flight,radius; };
    Boulder boulders[12];
    float nextBoulder;
    V rimSafe(V p,float clearance)const{
        if(!craterOpen)return p;
        const V delta=p-ventCenter;
        const float r=craterRadius+clearance;
        if(delta.dot(delta)>=r*r)return p;
        return ventCenter+(delta.dot(delta)<.0001f?V{0,1}:delta.unit())*r;
    }
    V aroundVent(V p,V goal)const{
        const V route=(goal-p).unit();
        if(!craterOpen)return route;
        const V radial=p-ventCenter;
        const float along=-radial.dot(route);
        if(along<=0||along>(goal-p).length()||radial.dot(radial)-along*along>35.f)return route;
        const V normal=radial.unit(),side={-normal.z,normal.x};
        return (side*(route.dot(side)<0?-1.f:1.f)+normal*clamp(6.f-radial.length(),-.9f,.6f)).unit();
    }
    void collapseSummit(){
        craterOpen=true;
        for(int i=0;i<partySize();i++)party[i].p=rimSafe(party[i].p,.85f);
        for(int i=0;i<shardPileCount;i++){
            shardPiles[i].p=rimSafe(shardPiles[i].p,.7f);markShardPage(i);
        }
        centaur.parked=rimSafe(centaur.parked,1.f);
        for(auto& e:dead)if(e.hp>0)e.p=rimSafe(e.p,.6f);
    }
    void knockAway(int i,V origin,float damage,float distance){
        Actor& a=party[i];
        if(a.hp<=0||(i<localPlayers&&player(i).invulnerable>0))return;
        const V delta=a.p-origin;
        const V dir=delta.dot(delta)<.001f?bearings[i*3]:delta.unit();
        wound(i,origin,damage);
        a.p=travel(a.p,dir*distance,mounted(i)?.72f:.41f);
    }
    void advanceEruption(float dt){
        if(!craterOpen)return;
        for(auto& rock:boulders)if(rock.flight>0){
            const float before=rock.age;
            rock.age+=dt;
            if(before<rock.flight&&rock.age>=rock.flight){
                emit(BoulderImpact,0,rock.target,{},rock.radius);
                for(int i=0;i<partySize();i++)
                    if((party[i].p-rock.target).length()<rock.radius+.41f&&clear(rock.target,party[i].p,.04f))
                        knockAway(i,rock.target,22,2.8f);
            }
            if(rock.age>=rock.flight+.55f)rock={};
        }
        if(dragon.hp<=0)return;
        nextBoulder-=dt;
        if(nextBoulder>0)return;
        const bool blast=dragon.state==12;
        nextBoulder=blast?.38f:1.15f+.01f*roll(85);
        for(auto& rock:boulders)if(!rock.flight){
            const V near=party[roll(localPlayers)].p;
            const bool aimed=roll(100)<46;
            for(int attempt=0;attempt<18;attempt++){
                V q;
                if(aimed&&attempt<6)q=near+bearings[roll(12)]*(.05f*roll(72));
                else q=ventCenter+bearings[roll(12)]*(8.f+.1f*roll(245))+V{int(roll(9))-4.f,int(roll(9))-4.f};
                if(!inBounds(q)||!accessible(q)||!clear(q,q,.65f)||(q-ventCenter).length()<7.1f)continue;
                // Leave at least a second to dodge after the cinematic releases control.
                rock={q,0,high(1.85f+.01f*roll(90),blast?dragon.duration-dragon.elapsed+1.15f:0),1.25f+.01f*roll(56)};
                break;
            }
            break;
        }
    }
