// Shared Nightward poses in centimetres, submitted as Blender instances.
// Each frame rebuilds the batches. No extra actors, timers or gameplay state.
template<class TClient> struct TWeave {
    using V=Night::V;
    using Sim=Night::Simulation;
    TClient* Host;
    explicit TWeave(TClient* In):Host(In){}
    bool bFirstPerson=false;
    FVector ViewOrigin{};
    enum class EShape : uint8 { Beam, Ring, Shard };
    static constexpr uint32 Lit=0x1000000,Gold=0xd7a34e,Star=Lit|0xffdf86,Frost=Lit|0x70e9ff,
                            Violet=Lit|0xc36cff,Jade=Lit|0x52ffae,Flame=Lit|0xff7932;
    inline static const FVector Up{0,0,1};
    static float Ease(float X){return FMath::SmoothStep(0.f,1.f,X);}
    static FVector Radial(float A){return FVector(FMath::Cos(A),FMath::Sin(A),0);}
    static FVector Position(V D){return FVector(-D.z,D.x,0)*100;}
    FVector Position(V P,float H)const{return Host->Pos(P,H)*100;}
    FVector WandPoint(const Sim& Game,int I)const{
        const FVector Hand=Host->WandPoint[I]*100;
        const FVector Heart=Position(Game.party[I].p,1.3f+Game.player(I).jumpHeight+Host->WizardLift(I)+Game.riderLift(I));
        return FVector::DistSquared(Hand,Heart)<22500?Hand:Heart;
    }
    static int Dye(uint32 Hue){
        switch(Hue&0xffffff){
        case 0x278bff:case 0x397acd:case 0x438ec9:return 0;
        case 0xff7932:case 0xffb327:return 1;
        case 0x49a83b:case 0x52ffae:case 0x459161:case 0x79a73b:case 0x4b8a53:return 2;
        case 0xc36cff:case 0xa796ff:case 0x542b77:return 3;
        case 0xff79a3:return 4;
        case 0xd7a34e:case 0xffdf86:return 5;
        case 0x70e9ff:case 0x7fbffa:return 6;
        default:return 7;
        }
    }
    void TrimSchools(){}
    void SchoolPart(EShape Shape,uint32 Hue,FVector P,FVector Axis,float W,float H){
        if(W<.001f||H<.001f||Axis.IsNearlyZero())return;
        // Let the stream form beyond the wand rather than filling the
        // near plane with a single opaque blade or the base of a rod.
        if(bFirstPerson){
            if(Shape==EShape::Shard){
                const float Dist=float((P-ViewOrigin).Size());
                const float Fade=Ease((Dist-42.f)/202.f);
                W*=Fade;H*=Fade;
                if(Fade<.035f)return;
            }else if(Shape==EShape::Beam){
                const float Dist=float((FMath::ClosestPointOnSegment(ViewOrigin,P,P+Axis)-ViewOrigin).Size());
                W*=Ease((Dist-19.f)/89.f);
                if(W<.035f)return;
            }else{
                const FVector Delta=ViewOrigin-P,N=Axis.GetSafeNormal();
                if(FMath::Abs(Delta|N)<21.f && FMath::Abs(FVector::VectorPlaneProject(Delta,N).Size()-100*W)<20.)return;
            }
        }
        const int D=Dye(Hue);
        const FRotator Turn=FRotationMatrix::MakeFromZ(Axis).Rotator();
        if(Shape==EShape::Ring)Host->Band(P*.01,W,D,Turn);
        else if(Shape==EShape::Beam){
            if(Hue&Lit)Host->Ray(P*.01,(P+Axis)*.01,D,W*.43f);
            else Host->Put(Hue==0x674130?"LBark":Hue==0x210f37?"LOnyx":Hue==0x355736?"LStem":"LAlloy",
                           (P+Axis*.5)*.01,Turn,FVector(W*.01,W*.01,H));
        }else{
            const char* Piece=Host->Gems(D);
            switch(Hue){
                case 0x210f37:case 0x542b77: Piece="LObsidian";break;
                case 0x24133e:Piece="LSpirit";break;
                case 0x397acd:Piece="LFrostHelm";break;
                case 0x343747:case 0x522633:Piece="LCoal";break;
                case 0x195541:case 0x459161:case 0x79a73b:case 0x4b8a53:Piece="LBud";break;
                case Lit|0x49a83b:Piece="LFrond";break;
                case Lit|0xff79a3:Piece="LPetal";break;
                case Lit|0xff7932:Piece="LCinder";break;
            }
            Host->Put(Piece,P*.01,Turn,FVector(W*.0058,W*.0058,H*.017));
        }
    }
    #define NIGHTWARD_INSTANCED_SORCERY
    #include "VigilSchools.inl"
    #undef NIGHTWARD_INSTANCED_SORCERY
    #include "Sorcery.inl"
};
