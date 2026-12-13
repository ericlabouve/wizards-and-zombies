#pragma once

namespace VigilInput
{
// Sample button edges together, even when a quick click starts and ends between frames.
struct MouseGestures
{
    enum Button { LeftButton=1, RightButton=2, Both=4 };
    int pending=0, active=0, pressed=0, down=0;
    bool chord=false, weaving=false, focused=false;
    float age=0;

    void sample(float dt,int edges,int held,bool canWeave,bool useChord,bool forward,bool backward)
    {
        if(forward||backward)focused=forward&&!backward;
        pressed=down=0;
        if(chord){
            if((held|edges)==3 && edges)pressed=Both;
            if(held==3)down=Both;
            if(!held)chord=false;
            return;
        }
        if(useChord && edges && (edges|held)==3){
            pending=active=0;
            weaving=false;
            chord=held!=0;
            pressed=down=Both;
            return;
        }
        active&=held;
        if(edges&LeftButton)weaving=canWeave;
        age=edges?0:age+dt;
        if(useChord){
            if(edges)pending=edges;
            if(pending && (!(pending&held)||age>=.085f)){
                pressed=pending;
                active|=pending&held;
                pending=0;
            }
            down=active|pressed;
        }else{
            pressed=edges;
            down=held|edges;
        }
        if(weaving){
            down&=~LeftButton;pressed&=~LeftButton;
            if(!(held&LeftButton)){
                if(age<.25f){pressed|=LeftButton;down|=LeftButton;}
                weaving=false;
            }
        }
    }
};
}
