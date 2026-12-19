// clang++ -std=c++17 -O2 Astra/Tests/HordeSteps.cpp -o .web-build/horde-steps && .web-build/horde-steps
#include "RigMath.h"
#include "../Source/Astral/GuardPlates.inl"
struct Rig {
    using V=Night::V;
    using Sim=Night::Simulation;
    struct State {float age=0;bool adventure=false,meadowActive=false;} G;
    struct Fx {float WhirlpoolDepth(State,const Night::Actor&){return 0;}} Weave;
    FVector Bind[8][12]={
#include "../Source/Astral/ActorBind.inl"
    };
    const char* Part[8][12]{},*Crest[3]{},*EyesOfDead[3]{};
    FVector EnemyCrown[Night::MaxDead]{};
    FVector joints[12];
    FQuat rotations[12];
    float x=0,z=0;
    float Height(V p)const{return x*p.x+z*p.z;}
    float AdventureHeight(V p)const{return Height(p);}
    FVector Pos(V p,float u)const{return {-p.z,p.x,u+Height(p)};}
    void Emit(const char*,FVector,FQuat,float){}
    void EmitHorde(int,int i,const char*,FVector v,FQuat q,float){
        assert(i>=0&&i<12&&std::isfinite(v.Size())&&std::abs(q.x.Size()-1)<1.e-5);
        joints[i]=v;
        rotations[i]=q;
    }
#include "../Source/Astral/WizardSteps.inl"
#include "../Source/Astral/HordeTravel.inl"
#include "../Source/Astral/HordePose.inl"
};
static void damageStages(){
    for(int slot=0;slot<Night::MaxDead;slot++)for(int model=4;model<7;++model){
        auto guard=FGuardPlates::Fit(slot,model,100.f,100.f);
        assert(!guard.Cracked&&!guard.Gone);
        if(model==6)assert(guard.Worn==3);
        unsigned lost=0;
        for(int hp=100;hp>=0;hp--){
            const auto next=FGuardPlates::Fit(slot,model,float(hp),100.f);
            assert(!(lost&guard.Breaking(next)));
            assert(!(guard.Breaking(next)&~guard.Cracked));
            lost|=guard.Breaking(next);
            guard=next;
        }
        assert(lost==guard.Worn);
        assert(FGuardPlates::Fit(slot,model,100,100).Breaking(guard)==guard.Worn);
    }
}
int main(){
    damageStages();
    int sweeps=0,frames=0,contacts=0;
    double low=0,high=0,slip=0,closest=5;
    for(int hz:{15,30,60,120})for(int kind:{0,1,2})for(int side=0;side<8;side++)
    for(int hill=0;hill<5;hill++)for(float speed:{.85f,1.8f,2.25f}){
        Rig d;
        ++sweeps;
        d.x=hill==1?.27f:hill==2?-.27f:0;
        d.z=hill==3?.25f:hill==4?-.25f:0;
        d.G.adventure=d.G.meadowActive=hill!=0;
        const Night::V dir{std::sin(side*PI*.25f),-std::cos(side*PI*.25f)};
        Night::Actor a{};
        a.hp=100;a.type=kind;a.speed=speed;
        const float dt=1.f/hz,scale=kind==2?1.48f:kind==1?.92f:1.f;
        FVector last[2]{};
        bool on[2]{};
        for(int f=0;f<6*hz;f++){
            frames++;
            const float t=f*dt;
            if(f>0&&f<hz*2)a.p=a.p+dir*(speed*dt);
            a.stun=t>=2.5f&&t<2.97f?1.f:0.f;
            a.mind.shoveLeft=t<2.5f?0:std::max(0.f,Rig::Sim::ShoveTime+2.5f-t);
            a.mind.shove=dir*2.2f;
            if(a.mind.shoveLeft)a.p=a.p+dir*(2.2f*dt*2.f*a.mind.shoveLeft/.28f/.28f);
            if(f==hz*4)a.p={15,-17};
            a.mind.swipeLeft=t>4.5f&&t<5?5-t:0;
            a.casting=t>=5?std::max(0.f,Rig::Sim::SwipeRecovery-(t-5.f)):0.f;
            d.G.age=t;
            d.TrackHorde(0,a,f==0,dt,0,{},102.31f,scale,.35f);
            auto& m=d.HordeTravel[0];
            assert(m.Phase>=0&&m.Phase<2*PI);
            if(f==hz)assert(m.Across*dir.x-m.Ahead*dir.z>.99f);
            if(f==hz*4)assert(m.Weight==0&&m.ShoveAge==1);
            d.HordePose(0,kind+4,a,{},scale,t,.35f,0,false,0,0,{},0,{});
            const Rig::FWizardSteps cycle{m.Duty,m.Stride,0};
            for(int k=0;k<2;++k){
                auto foot=d.joints[k+10];
                bool planted=t>=.9f&&t<2.f&&cycle.At(m.Phase,k).Clearance==0;
                for(float x:{kind==2?-.069f:-.03f,kind==2?.228f:.18f}){
                    const FVector p=foot+d.rotations[k+10].RotateVector({x*scale,0,-.116*scale});
                    const double h=p.Z-d.Height({float(p.Y),float(-p.X)});
                    low=std::min(low,h);
                    if(planted)high=std::max(high,h);
                }
                if(planted&&on[k]&&side==0){
                    slip=std::max(slip,std::abs(foot.X-last[k].X));
                    ++contacts;
                }
                last[k]=foot;on[k]=planted;
            }
            closest=std::min(closest,(d.joints[10].Y-d.joints[11].Y)/scale);
        }
    }
    assert(contacts>9000&&slip<.0001&&low>-.001&&high<.004&&closest>.172);
    std::printf("%d sweeps, %d frames, %d forward support pairs, contact range %.4f .. %.4f m, slip %.6f m, spacing %.3f m\n",
        sweeps,frames,contacts,low,high,slip,closest);
}
