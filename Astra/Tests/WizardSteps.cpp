// clang++ -std=c++17 -O2 Astra/Tests/WizardSteps.cpp -o .web-build/steps && .web-build/steps
#include "RigMath.h"
struct Rig {
    using V=Night::V;
    struct State {float Ahead=1,Lateral=0,Brake=0,Touch=0;} WizardMotion[4];
    struct { Night::Actor party[4]{}; } G;
    FVector Bind[8][12]={
#include "../Source/Astral/ActorBind.inl"
    };
    float x=0,z=0;
    float Height(V p) const{return x*p.x+z*p.z;}
#include "../Source/Astral/WizardSteps.inl"
#include "../Source/Astral/WizardGait.inl"
};
int main(){
    constexpr float tempo[]={1.f,.92f,1.06f,1.10f};
    // Lowest ring of each shoe in the bank, taken independently of the solver.
    constexpr float depth[]={.1157f,.1084f,.1150f,.1148f};
    constexpr float width[][2]={{.020f,.015f},{.077f,.074f},{.027f,.030f},{.017f,.031f}};
    int sweeps=0,contacts=0;
    double low=0,high=0,slip=0,closest=5;
    for(int model=0;model<4;++model)for(int side=0;side<8;++side)
    for(int slope=0;slope<5;++slope)for(float speed:{1.f,2.15f,3.3f,5.1f}){
        Rig d;
        ++sweeps;
        auto* b=d.Bind[model];
        auto& motion=d.WizardMotion[0];
        motion.Ahead=cosf(PI*.25f*side);motion.Lateral=sinf(PI*.25f*side);
        d.x=slope==1?.29:slope==2?-.29:0;
        d.z=slope==3?.299:slope==4?-.299:0;
        const float r=Night::clamp((speed-2.45f)/2.4f,0.f,1.f),run=r*r*(3.f-2*r);
        const auto gait=Rig::FWizardSteps::Fit(speed,run,motion.Lateral,tempo[model]);
        FVector last[2]{};
        bool on[2]{};
        double prior=0;
        for(int f=0;f<240;f++){
            float phase=f*gait.Frequency/60;
            const auto pose=d.WizardFooting(0,model,{},b,gait,phase,1.f,run,0,0,0);
            assert(std::isfinite(pose.Offset.Z));
            assert(!f||std::abs(pose.Offset.Z-prior)<.05);
            prior=pose.Offset.Z;
            FVector pair[2]{};
            for(int k=0;k<2;k++){
                int j=6+k*2;
                const FVector knee=pose.Offset+b[j]+pose.Upper[k].RotateVector(b[j+1]-b[j]);
                const FVector ankle=knee+pose.Lower[k].RotateVector({0,0,d.AnkleHeight-b[j+1].Z});
                const FVector sole=ankle+pose.Shoe[k].RotateVector({.05,width[model][k]*(k?-1.:1.),-depth[model]});
                pair[k]=sole;
                bool planted=gait.At(phase,k).Clearance==0;
                if(planted){
                    const double h=sole.Z-d.Height({float(sole.Y),float(-sole.X)});
                    assert(std::isfinite(h)&&h>-.001&&h<.013);
                    // Include strafing and diagonal travel. A planted boot
                    // must cancel the full horizontal displacement.
                    if(on[k]){
                        const auto drift=sole-last[k]+FVector(motion.Ahead,motion.Lateral,0)*(speed/60.f);
                        slip=std::max(slip,std::hypot(drift.X,drift.Y));
                    }
                    low=std::min(low,h);high=std::max(high,h);contacts++;
                }
                last[k]=sole;on[k]=planted;
            }
            closest=std::min(closest,pair[0].Y-pair[1].Y);
        }
    }
    assert(closest>.17&&slip<.001);
    printf("%d gait sweeps, %d contacts, range %.4f .. %.4f m, peak slip %.6f m, spacing %.3f m\n",
        sweeps,contacts,low,high,slip,closest);
}
