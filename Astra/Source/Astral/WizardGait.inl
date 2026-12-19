// Independent calf and shoe sections meet at this authored ankle height.
// A shoe rotates to match the ground, even while the shin folds over it.
static constexpr float AnkleHeight=.116f;

struct FWizardFooting {
    FQuat Upper[2],Lower[2],Shoe[2];
    FVector Offset=FVector::ZeroVector;
};
FWizardFooting WizardFooting(int who,int model,const FQuat& facing,const FVector* bind,
    const FWizardSteps& gait,float phase,float pace,float run,float breath,float brace,float dodge) const{
    FWizardFooting pose;
    const auto& travel=WizardMotion[who];
    const V pos=G.party[who].p;
    const float level=Height(pos);
    const auto ground=[&](float x,float y){
        const FVector offset=facing.RotateVector(FVector(x,y,0));
        return Height({pos.x+float(offset.Y),pos.z-float(offset.X)})-level;
    };
    const float lateral=FMath::Abs(travel.Lateral);
    const float kick=travel.Brake,weight=FMath::Cos(phase)*pace;
    const float transfer=weight*(.032f-.013f*run);
    const float slope=ground(.27f,0)-ground(-.27f,0);
    const float bankGrade=ground(0,.23f)-ground(0,-.23f);
    // Offset the hips downhill over a bank. With the shoulders turned
    // uphill the planted leg can reach through a full stride without
    // suddenly dropping the body each time the trailing knee straightens.
    const float shift=(.028f*pace+.047f*kick)*travel.Ahead-slope;
    const float sway=transfer+.054f*kick*travel.Lateral-bankGrade;
    // Keep the pelvis soft through impact and have the supporting knee
    // absorb body momentum, rather than bending both boots with it.
    float pelvis=-.015f+.003f*breath-.0025f*brace-pace*(.057f+.035f*run)-.077f*kick-
        .23f*(FMath::Abs(slope)+FMath::Abs(bankGrade))-
        .053f*travel.Touch-.089f*dodge+.008f*weight*weight*(1.f-2*run);
    const float guide=.058f*(1-pace)+.0021f*brace;
    float along[2],apart[2],ankle[2],thighLength[2];
    for(int k=0;k<2;k++){
        const auto step=gait.At(phase,k);
        const int j=6+2*k;
        const float side=k?-1.f:1.f;
        const float stretch=gait.Reach*step.Stroke*pace;
        const float x=stretch*travel.Ahead+side*guide;
        // Leave room for the inside heel on a strafe. Clamping the planted
        // leg after this point would pull the boot along with the pelvis.
        const float spread=pace*lateral*.098f+.039f*dodge+.052f*kick;
        const float lane=FMath::Max(.096f+pace*lateral*gait.Reach,side*float(bind[j+1].Y)+spread);
        const float y=side*FMath::Max(.096f,lane+side*stretch*travel.Lateral);
        along[k]=x-float(bind[j].X)-shift;
        apart[k]=y-float(bind[j].Y)-sway;
        // Heel, toe, outward displacement and sole depth in AShoe*_0/1.
        // The atelier boots have different ankle offsets on each side.
        static constexpr float boot[][2][4]={
            {{-.012f,.252f,.020f,.1157f},{-.040f,.224f,.015f,.1157f}},
            {{-.057f,.156f,.077f,.1084f},{-.055f,.154f,.074f,.1084f}},
            {{-.090f,.190f,.027f,.1150f},{-.096f,.184f,.030f,.1150f}},
            {{-.079f,.211f,.017f,.1148f},{-.079f,.205f,.031f,.1148f}}};
        const auto& b=boot[model][k];
        const float center=y+side*b[2];
        const float heel=ground(x+b[0],center),toe=ground(x+b[1],center);
        const float pitch=FMath::RadiansToDegrees(FMath::Atan2(toe-heel,b[1]-b[0]));
        const float roll=FMath::RadiansToDegrees(FMath::Atan2(
            ground(x,center-.06f)-ground(x,center+.06f),.12f));
        const float clearance=step.Clearance*pace*(.123f+.157f*run);
        pose.Shoe[k]=Rotary(pitch-(27.f+run*23.f)*step.Roll*pace,
            -side*3.f*(1.f-pace)+travel.Lateral*pace*7,roll);
        float seat=-10.f;
        // Sample the actual rotated sole. Both contact edges stay above
        // the slope, without the planted toe scraping through the floor.
        for(int edge=0;edge<2;edge++){
            const auto point=pose.Shoe[k].RotateVector(FVector(b[edge],side*b[2],-b[3]));
            seat=FMath::Max(seat,ground(x+float(point.X),y+float(point.Y))-float(point.Z));
        }
        ankle[k]=seat+.002f+clearance;
        thighLength[k]=float((bind[j+1]-bind[j]).Size());
        const float length=thighLength[k]+float(bind[j+1].Z)-AnkleHeight;
        const float reach=FMath::Sqrt(FMath::Max(.01f,length*length-along[k]*along[k]-apart[k]*apart[k]));
        pelvis=FMath::Min(pelvis,ankle[k]+reach-float(bind[j].Z)-.002f);
    }
    pose.Offset=FVector(shift,sway,pelvis);
    for(int k=0;k<2;k++){
        const int j=6+2*k;
        const float upper=thighLength[k],lower=float(bind[j+1].Z)-AnkleHeight;
        const float drop=FMath::Max(.2f,float(bind[j].Z)+pelvis-ankle[k]);
        const float span=FMath::Sqrt(drop*drop+apart[k]*apart[k]);
        const float knee=FMath::Acos(FMath::Clamp((span*span+along[k]*along[k]-upper*upper-lower*lower)/(2*upper*lower),-1.f,1.f));
        const float hip=FMath::Atan2(along[k],span)+FMath::Atan2(lower*FMath::Sin(knee),upper+lower*FMath::Cos(knee));
        const FQuat bank=Rotary(0,0,FMath::RadiansToDegrees(FMath::Atan2(-apart[k],drop)));
        // The sculpted resting legs are staggered. Undo the authored
        // hip-to-knee tilt before applying the solved pitch and bank.
        const FVector axis=bind[j+1]-bind[j];
        const float untilt=FMath::Atan2(-float(axis.X),-float(axis.Z));
        const float unroll=FMath::Atan2(float(axis.Y),FMath::Sqrt(float(axis.X*axis.X+axis.Z*axis.Z)));
        pose.Upper[k]=bank*Rotary(FMath::RadiansToDegrees(hip))*
            Rotary(0,0,FMath::RadiansToDegrees(unroll))*Rotary(FMath::RadiansToDegrees(untilt));
        pose.Lower[k]=bank*Rotary(FMath::RadiansToDegrees(hip-knee));
    }
    return pose;
}
