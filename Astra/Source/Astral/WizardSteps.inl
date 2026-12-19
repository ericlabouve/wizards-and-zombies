// The two stance windows are centred half a turn apart. Retain a linear
// ground stroke, then reverse in a cubic arc with the same velocity on
// both sides of toe-off and heel strike. Running adds a short suspended
// phase. Lengths are measured in metres from the exported hip pivots.
struct FWizardSteps {
    float Duty,Reach,Frequency;
    struct FPlacement {
        float Stroke,Clearance,Roll;
    };
    static FWizardSteps Fit(float speed,float run,float across,float tempo){
        const float duty=.505f-.221f*run;
        const float rate=(6.2f+run*4.95f)*tempo;
        const float length=Night::clamp(PI*duty*speed/rate,.13f,.319f);
        const float lateral=.133f/Night::high(.01f,Night::absVal(across));
        // The inside boot cannot cross its partner. Shorten a sideways
        // step before accelerating it, and cap cadence on a dash.
        const float reach=Night::low(length,lateral);
        // At the cadence cap shorten the contact window so a planted
        // boot still travels backwards at the player's ground speed.
        const float cadence=Night::low(15.8f,PI*duty*speed/reach);
        const float contact=speed>.001f?Night::low(duty,cadence*reach/(PI*speed)):duty;
        return {contact,reach,cadence};
    }
    FPlacement At(float phase,int foot)const{
        const float u=FMath::Frac(phase/(2*PI)+.5f*Duty+.5f*foot);
        if(u<=Duty)return {1-2*u/Duty,0,0};
        const float t=(u-Duty)/(1-Duty);
        const float derivative=(1-Duty)/Duty;
        const float stroke=2*(t*t*(3-2*t)-derivative*t*(1-t)*(1-2*t))-1;
        const float arc=FMath::Sin(PI*t);
        return {stroke,arc*arc,arc*arc*(1.f-1.45f*t)};
    }
};
