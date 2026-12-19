#include "CouchFrame.inl"
FCouchFrame SharedFrame{};
int SharedMap=-1;
float SharedClock=-1;
bool CouchView()const{
    return SharedRun()&&!InSky()&&!InDraw()&&!Cinema()&&!Passage()&&!G.won;
}

void CouchLens(float dt,FVector& eye,FRotator& rot,float& fov){
    FCouchFrame::Subject players[2];
    int count=0;
    for(int i=0;i<2;i++){
        const auto& actor=G.party[i];
        if(actor.hp<=0)continue;
        const float floor=Height(actor.p);
        const float hover=Sim::mantaLift(G.manta[i].left)+G.riderLift(i);
        const float body=hover+G.player(i).jumpHeight+WizardLift(i);
        players[count++]={actor.p,floor,floor+body+2.63f,hover};
    }
    if(!count){
        const float floor=Height(G.party[Seat].p);
        players[count++]={G.party[Seat].p,floor,floor+2.63f,0};
    }
    int32 width=0,height=0;
    PC->GetViewportSize(width,height);
    const float aspect=width>0&&height>0?float(width)/float(height):16.f/9;
    // Maintain a known horizontal projection, including on ultrawides.
    fov=FCouchFrame::FieldOfView(aspect);
    const float tanX=FMath::Tan(FMath::DegreesToRadians(fov*.5f));
    const bool reset=SharedMap!=G.map||SharedClock<0||Time<SharedClock||Time-SharedClock>.35f;
    SharedMap=G.map;SharedClock=Time;
    const float slide=1-FMath::Exp(-dt*(ReduceMotion?4.6f:7.7f));
    const float zoom=1-FMath::Exp(-dt*(ReduceMotion?1.34f:2.46f));
    SharedFrame.Follow(players,count,tanX,tanX/aspect,slide,zoom,reset);
    rot=FRotator(-FCouchFrame::Pitch,0,0);
    const FVector center(-SharedFrame.At.z,SharedFrame.At.x,SharedFrame.Floor);
    eye=center-rot.Vector()*SharedFrame.Range;
    Lantern->SetWorldLocation((center+FVector(0,0,2.4))*100);
}

// Input uses the camera that drew the cursor's current frame. Follow its
// deprojected ray down to the actual terrain, including Pyre's caldera,
// the sloped strand and the garden hills. A flat Z plane misses those.
bool CouchTarget(float pixelX,float pixelY,V& ground) const{
    FVector origin,direction;
    if(!CouchView()||!PC->DeprojectScreenPositionToWorld(pixelX,pixelY,origin,direction))return false;
    return FCouchFrame::Ground({float(origin.Y*.01),float(-origin.X*.01)},origin.Z*.01,
        {float(direction.Y),float(-direction.X)},direction.Z,ground,[&](V p){return Height(p);});
}
