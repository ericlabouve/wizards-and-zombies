#include "../Source/Nightward/Simulation.h"
#include <algorithm>
#include <cassert>
#include <chrono>
#include <cmath>
#include <cstdio>
using namespace Night;
int main() {
    constexpr float dt = 1.f / 60.f;
    for (int m = 0; m < 3; ++m) {
        Simulation g{};
        g.start(m, m, 8329 + m);
        g.opened = (1 << g.arena().roomCount) - 1;
        g.rebuildMap();
        g.party[0].p = Simulation::CentaurSites[m].home;
        g.interact();
        assert(g.centaur.riding);
        int highest = 0;
        unsigned long events = 0;
        int casts = 0;
        auto t = std::chrono::steady_clock::now();
        for (int frame = 0; frame < 3600 * 60; frame++) {
            auto const player = g.party[0].p;
            V toward = {0, -1};
            float nearest = 1e8f;
            for (auto const &e : g.dead)
                if (e.hp > 0) {
                    V d = e.p - player;
                    if (d.dot(d) < nearest) {
                        nearest = d.dot(d);
                        toward = d.unit();
                    }
                }
            const float a = frame * .00088f + m;
            V waypoint = {float(std::sin(a) * 18.), float(std::cos(1.6 * a) * 18.)};
            V move = (waypoint - player).unit();
            if (frame % 720 > 480)
                move = {-toward.z, toward.x};
            int slot = 0;
            if (frame % 340 < 2)
                slot = 1;
            else if (frame % 261 < 3)
                slot = 2;
            else if (frame % 131 < 3)
                slot = 3 + (frame / 131) % 4;
            // A soak scene with a surviving lead keeps high waves populated for the full hour.
            g.invulnerable = std::max(.25f, g.invulnerable);
            g.step(dt, move, toward, -.07f, slot, false, false, false, false);
            events += g.eventCount;
            for (int e = 0; e < g.eventCount; e++)
                if (g.events[e].type == Release)
                    ++casts;
            assert(!g.over && g.centaur.riding && g.inBounds(g.party[0].p));
            assert(std::isfinite(g.party[0].p.x) && std::isfinite(g.party[0].p.z));
            assert(g.eventCount <= MaxEvents && g.castMana >= 0 && g.living >= 0 && g.living <= MaxDead);
            if (frame % 120 == 0) {
                int active = 0;
                for (auto const &e : g.dead)
                    if (e.hp > 0) {
                        active++;
                        assert(std::isfinite(e.p.x) && std::isfinite(e.p.z));
                    }
                assert(active == g.living);
                highest = std::max(highest, active);
            }
        }
        double elapsed = std::chrono::duration<double>(std::chrono::steady_clock::now() - t).count();
        std::printf("%s: 60 simulated min at 60 ticks/s; wave %d, %d kills, %d casts, %d peak enemies, %lu "
                    "events, %.2fs elapsed.\n",
                    arenas[m].name, g.wave, g.kills, casts, highest, events, elapsed);
        std::fflush(stdout);
        assert(g.wave >= 12 && casts > 50 && highest > 30);
    }
}
