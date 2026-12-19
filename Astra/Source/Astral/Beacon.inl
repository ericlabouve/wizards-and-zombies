#include "BeaconRoute.inl"
FGoldenTrail Trail;
void GuideLights(){
    auto& route=Trail;
    const int lead=SharedRun()&&G.party[0].hp<=0?1:Seat;
    const V p=G.party[lead].p;
    const int seal=RealmGoal();
    const int gate=seal>=0?seal:FGoldenTrail::StoryGoal(G);
    if(gate==-1||Test==92||Test==94||Cinema()||Reading()||G.soaring(lead)||G.party[lead].hp<=0){
        route.Count=0;route.Gate=-1;return;
    }
    const float clearance=G.mounted(lead)?Sim::MountedRadius:.41f;
    const bool reroute=route.Count>1&&!G.clear(p,route.Point[1],clearance-.001f);
    if(reroute||route.Mask!=G.opened||route.Depth!=G.crossing.depth||route.Gate!=gate||Time>=route.Next||Time<route.Next-.31f){
        route.Mask=G.opened;route.Depth=G.crossing.depth;route.Gate=gate;
        route.Next=Time+.3f;route.Find(G,p,gate,clearance);
    }
    if(!route.Count)return;
    route.Point[0]=p;
    const float drift=ReduceMotion?.55f:FMath::Frac(Time*.76f);
    constexpr float pitch=2.08f;
    float advance=1.1f+pitch*drift;
    for(int j=1;j<route.Count;j++){
        const auto delta=route.Point[j]-route.Point[j-1];
        const float dist=delta.length();
        while(advance<dist){
            const V at=route.Point[j-1]+delta.unit()*advance;
            // Swept brass arrowheads read as directions even on wet rock.
            // Keep a quiet foreground and taper to points beyond the next bend.
            const float distance=(at-p).length();
            const float a=FMath::Clamp((distance-.65f)*.6f,.12f,1.f);
            const FVector loc=Pos(at,.24f+.046f*FMath::Sin(Time*2.f+distance));
            const FVector forward=FVector(-delta.z,delta.x,0).GetSafeNormal();
            const FVector wing(-forward.Y,forward.X,0);
            if(distance<16.f&&advance>.46f){
                for(float side:{-1.f,1.f}){
                    const FVector edge=loc+(-forward*.42+wing*(.34*side)+FVector(0,0,.09))*a;
                    Ray(edge,loc,5,1.65f*a);
                    Put(Gems(5),edge,FRotationMatrix::MakeFromZ(edge-loc).Rotator(),FVector(.055,.055,.14)*a);
                }
            }
            Put(Gems(5),loc,FRotator(0,Time*48,0),FVector(.106,.106,.16)*a);
            Put(Gems(6),loc+FVector(0,0,.18)*a,FRotator::ZeroRotator,FVector(.045)*a);
            advance+=pitch;
        }
        advance-=dist;
    }
    // Entrance, birds and Aster already have distinct in-world markers.
    if(gate<0)return;
    const FVector marker=Pos(route.End,3.7f+.16f*FMath::Sin(Time*2));
    Put(Gems(5),marker,FRotator(0,Time*41,0),FVector(.24,.24,.52));
    Band(marker,.57f,5,FRotator(0,Time*31,68));
    Band(marker,.4f,6,FRotator(0,-Time*31,76));
    for(int i=0;i<9;i++)Put(Gems(5),marker-FVector(0,0,.72+.24*i),FRotator::ZeroRotator,FVector(.04));
}
