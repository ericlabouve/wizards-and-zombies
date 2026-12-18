// Nacre crosses the sky at a quiet intermission. Her pearls can be
// gathered by any combination of living players, in either direction.
    struct {
        int serial,mask,path,lastWave;
        float introduction,trial,chorus,flight;
    } nacre;
    static constexpr float Passage=6.5f,SongDuration=35.f,TrailTime=22.f;
    struct Migration { int required; V knot[7]; };
    static constexpr Migration routes[]={
        {0,{{-6,8},{-3,9},{0,8},{1,5},{-1,2},{0,-1},{3,-3}}},
        {1,{{0,2},{-3,3},{-6,4},{-9,4},{-12,4},{-15,4},{-18,6}}},
        {2,{{0,2},{3,3},{6,4},{9,4},{12,4},{15,4},{18,6}}},
        {4,{{-12,-10},{-15,-11},{-18,-10},{-20,-13},{-18,-16},{-16,-18},{-19,-18}}},
        {8,{{12,-10},{15,-11},{18,-10},{20,-13},{18,-16},{16,-18},{19,-18}}},
        {5,{{-16,4},{-16,1},{-15,-2},{-16,-5},{-16,-8},{-17,-11},{-15,-14}}},
        {10,{{16,4},{16,1},{15,-2},{16,-5},{16,-8},{17,-11},{15,-14}}},
        {16,{{0,2},{-1,5},{0,8},{1,11},{0,14},{-1,17},{0,20}}},
        {32,{{0,2},{-1,-1},{0,-4},{1,-7},{0,-10},{-1,-13},{0,-16}}},
        {36,{{0,-14},{-3,-15},{-6,-15},{-9,-15},{-12,-15},{-15,-14},{-18,-13}}},
        {40,{{0,-14},{3,-15},{6,-15},{9,-15},{12,-15},{15,-14},{18,-13}}},
        {17,{{-16,4},{-17,7},{-17,10},{-16,13},{-16,16},{-15,19},{-12,20}}},
        {18,{{16,4},{17,7},{17,10},{16,13},{16,16},{15,19},{12,20}}}
    };
    bool whaleScene()const{return map==4&&!training&&nacre.introduction>0;}
    void callNacre(){
        if(map!=4||training||wave<2||(nacre.serial&&wave-nacre.lastWave<4))return;
        // A living guardian can chase players between waves. Never pull the
        // camera away from a fight or freeze a telegraphed attack.
        if(dragon.state!=0&&dragon.state!=8&&dragon.state!=10)return;
        int possible[sizeof(routes)/sizeof(*routes)],n=0;
        for(const auto& path:routes){
            const int id=int(&path-routes);
            if((opened&path.required)!=path.required||(id==nacre.path&&nacre.serial))continue;
            possible[n++]=id;
        }
        // Geometry choice does not consume the combat or loot RNG.
        nacre.path=n?possible[(seed>>8)%n]:0;
        if(!nacre.serial)nacre.introduction=Passage;
        nacre.flight=0;
        nacre.serial++;nacre.trial=TrailTime;nacre.lastWave=wave;nacre.mask=0;
    }
    void tickNacre(float dt){
        if(map!=4||training)return;
        if(!nacre.serial)return;
        nacre.flight=low(17,nacre.flight+dt);
        nacre.chorus=decay(nacre.chorus,dt);
        if(nacre.trial<=0||nacre.introduction>0)return;
        for(int j=0;j<7;j++){
            const int bit=1<<j;
            if(nacre.mask&bit)continue;
            const V p=routes[nacre.path].knot[j];
            for(int i=0;i<localPlayers;i++){
                const auto& a=party[i];
                if(a.hp<=0)continue;
                const V offset=p-a.p;
                if(offset.dot(offset)>1.28f*1.28f||!clear(a.p,p,.02f))continue;
                nacre.mask|=bit;
                break;
            }
        }
        if(nacre.mask==127){
            nacre.trial=0;
            nacre.chorus=SongDuration;
            for(int i=0;i<localPlayers;i++)player(i).castMana=player(i).maxMana;
        }else nacre.trial=decay(nacre.trial,dt);
    }
    void snapshotNacre(float* out)const{
        if(!nacre.serial){
            for(int i=0;i<20;i++)out[i]=0;
            return;
        }
        out[0]=nacre.serial;out[1]=nacre.introduction;out[2]=nacre.trial;
        out[3]=nacre.mask;out[4]=nacre.chorus;
        for(int i=0;i<7;i++){
            const auto p=routes[nacre.path].knot[i];
            out[5+i*2]=p.x;out[6+i*2]=p.z;
        }
        out[19]=nacre.lastWave;
    }
