// Compose the shot in simulation metres. Reserve head room for the doubled
// silhouette and never put the camera behind a vault wall or another wizard.
struct FReliquaryCamera{
    using P=Night::V;
    P eye{},target{};
    float high=1.57f,look=1.41f,lens=52;
    static float growth(float progress){
        const float s=Night::clamp((progress-.58f)*2.5f,0,1);
        return s*s*(3-2*s);
    }
    static float size(const Night::Simulation& sim){
        return sim.duelPhase==1?1+growth(sim.potionProgress):sim.duelPhase>=2?2.f:1.f;
    }
    static P towardParty(const Night::Simulation& sim){
        const auto& caster=sim.dragon;
        const auto dir=(sim.party[sim.closestHuman(caster.p)].p-caster.p).unit();
        return dir.length()>.1f?dir:P{0,-1};
    }
    static P asterFacing(const Night::Simulation& sim){
        const auto& caster=sim.dragon;
        if(caster.state==1)return towardParty(sim);
        if(sim.duelPhase==3&&sim.dialogue==8){
            // Finish the threat looking at the wizards, then turn to the gate.
            const P from=towardParty(sim);
            const float turn=std::atan2(from.x*caster.dir.z-from.z*caster.dir.x,from.dot(caster.dir));
            const float q=Night::clamp((sim.escapeClock-1.64f)/.98f,0,1);
            const float a=turn*q*q*(3-2*q);
            return from*std::cos(a)+P{-from.z,from.x}*std::sin(a);
        }
        return caster.dir;
    }
    static FReliquaryCamera frame(const Night::Simulation& sim){
        FReliquaryCamera shot;
        const bool wizard=sim.dialogue==2||sim.dialogue==5;
        const bool portal=sim.duelPhase==3&&sim.dialogue>=9;
        const auto& actor=sim.party[0];
        const auto& foe=sim.dragon;
        const P subject=wizard?actor.p:foe.p;
        const P view=wizard?actor.dir:sim.dialogue==8?towardParty(sim):asterFacing(sim);
        const P front=view.length()>.1f?view.unit():P{0,-1};
        const P side={-front.z,front.x};
        const float height=wizard?1:size(sim);
        const float distance=portal?5.84f:2.78f*height;
        shot.look=portal?1.86f:(wizard?1.45f:1.51f)*height;
        shot.high=portal?3.14f:1.64f+(height-1)*.81f;
        shot.lens=portal?69:52;
        shot.target=portal?sim.escapeGate*.53f+subject*.47f:subject;
        const P pivot=portal?shot.target:subject;
        float best=-1.e6f;
        for(int n=0;n<12;n++){
            const float a=(portal?1.99f:wizard?-.46f:.46f)+((n+1)/2)*(n%2?-1:1)*.523599f;
            const P axis=front*std::cos(a)+side*std::sin(a);
            for(int step=0;step<7;step++){
                const float depth=distance*(1-.128f*step);
                const P candidate=pivot+axis*depth;
                if(!sim.inBounds(candidate)||!sim.clear(pivot,candidate,.19f)||
                   (portal&&(!sim.clear(subject,candidate,.1f)||!sim.clear(sim.escapeGate,candidate,.1f))))continue;
                float score=22-1.6f*n-2.1f*step;
                for(int i=0;i<sim.localPlayers;i++){
                    if(wizard&&i==0)continue;
                    const P delta=sim.party[i].p-pivot;
                    const float along=delta.dot(axis);
                    if(along>.13f&&along<depth+.39f&&(delta-axis*along).length()<.49f)score-=15;
                }
                if(score>best){best=score;shot.eye=candidate;}
                break;
            }
        }
        if(best<-1.e5f){
            shot.eye=pivot;shot.high=shot.look+3;
            shot.target=pivot+front*.21f;
        }
        return shot;
    }
};
