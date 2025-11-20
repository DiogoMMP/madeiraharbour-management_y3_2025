:-dynamic shortest_delay/3.
:-dynamic vessel/5.

% Ensure data facts are loaded from the local data.pl file
:- ensure_loaded('data.pl').

% ----------------------------
% TEMPORIZATION WITH 24h LIMIT
% ----------------------------

sequence_temporization(LV, SeqTriplets):-
        sequence_temporization1(0, LV, SeqTriplets).

sequence_temporization1(EndPrevSeq,[V|LV],[(V,TInActual,ToutActual)|SeqTriplets]):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual =< 24,
    sequence_temporization1(ToutActual,LV,SeqTriplets).

sequence_temporization1(EndPrevSeq,[V|LV],SeqTriplets):-
    vessel(V,TIn,_,TUnload,TLoad),
    ( (TIn > EndPrevSeq,!, TInActual is TIn)
    ;   TInActual is EndPrevSeq+1 ),
    ToutActual is TInActual + TUnload + TLoad - 1,
    ToutActual > 24, !,
    sequence_temporization1(EndPrevSeq,LV,SeqTriplets).

sequence_temporization1(_,[],[]).

% ---------------------------------
% GREEDY SEQUENCING (MAX WAIT TIME)
% ---------------------------------

sequence_greedy(SeqTriplets) :-
    findall(TIn-V, vessel(V,TIn,_,_,_), TInList),
    keysort(TInList, SortedTInList),
    maplist(arg(2), SortedTInList, LV),
    (LV = [] -> SeqTriplets = [] ; sequence_greedy_aux(0, LV, SeqTriplets)).

sequence_greedy_aux(_, [], []).
sequence_greedy_aux(EndPrevSeq, LV, [(Vessel, TInActual, ToutActual)|SeqTriplets]) :-

    findall(
        WaitTime - (Vessel, TInActual, ToutActual),
        (
            member(Vessel, LV),
            vessel(Vessel, TIn, _, TUnload, TLoad),
            ( (TIn > EndPrevSeq,!, TInActual is TIn)
            ;   TInActual is EndPrevSeq+1 ),
            ToutActual is TInActual + TUnload + TLoad - 1,
            ToutActual =< 24,
            (TInActual > TIn -> WaitTime is TInActual - TIn ; WaitTime is 0)
        ),
        WaitList
    ),

    WaitList = [_-_ | _],  
    keysort(WaitList, SortedWaitList),
    reverse(SortedWaitList, [ _ - (Vessel, TInActual, ToutActual) | _ ]),

    select(Vessel, LV, LVRest),
    sequence_greedy_aux(ToutActual, LVRest, SeqTriplets).

sequence_greedy_aux(_, _, []) :- !.

% --------------------------------
% GREEDY SEQ + DELAY COMPUTATION
% --------------------------------

obtain_seq_greedy_delay(SeqTriplets, SShortestDelay) :-
    sequence_greedy(SeqTriplets),
    sum_delays(SeqTriplets, SShortestDelay), !.

sum_delays([],0).
sum_delays([(V,TInActual,_)|LV],S):-
    vessel(V,TIn,_,_,_),
    (TInActual > TIn -> SV is TInActual - TIn ; SV is 0),
    sum_delays(LV,SLV),
    S is SV + SLV.

obtain_seq_shortest_delay(Dock, StaffList, CraneList,
                          SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    obtain_seq_greedy_delay(SeqBetterTriplets, SShortestDelay),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('      GREEDY ALGORITHM RESULTS          '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [Dock]),
    format('Assigned Staff: ~w~n', [StaffList]),
    format('Assigned Cranes: ~w~n', [CraneList]),
    nl,
    write('Greedy Sequence: '), write(SeqBetterTriplets), nl,
    write('Greedy Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate solution (Greedy): '), write(T), nl,
    write('========================================'), nl.

% ----------------------
% BRUTE FORCE EXHAUSTIVE
% ----------------------

obtain_seq_shortest_delay_bruteforce(Dock, StaffList, CraneList,
                                     SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    (obtain_seq_shortest_delay_bruteforce1 ; true),
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    get_time(Tf),
    T is Tf-Ti,
    nl,
    write('========================================'), nl,
    write('    BRUTE FORCE ALGORITHM RESULTS       '), nl,
    write('========================================'), nl,
    format('Assigned Dock: ~w~n', [Dock]),
    format('Assigned Staff: ~w~n', [StaffList]),
    format('Assigned Cranes: ~w~n', [CraneList]),
    nl,
    write('Best Sequence (Brute Force): '), write(SeqBetterTriplets), nl,
    write('Shortest Delay: '), write(SShortestDelay), nl,
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate optimal solution: '), write(T), nl,
    write('========================================'), nl.

obtain_seq_shortest_delay_bruteforce1 :-
    asserta(shortest_delay(_,100000,0)),
    findall(V, vessel(V,_,_,_,_), LV), !,
    permutation(LV, SeqV),
    sequence_temporization(SeqV, SeqTriplets),
    sum_delays(SeqTriplets, S),
    length(SeqTriplets, L),
    compare_shortest_delay(SeqTriplets, S, L),
    fail.

compare_shortest_delay(SeqTriplets,S,L):-
    shortest_delay(_,SLower,LLower),
    ( (S < SLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; (S =:= SLower, L > LLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; true).

% ----------------------------
% DELAY + FORMATTED PRINTING
% ----------------------------

vessel_delay((V, TInActual, _), Delay) :-
    vessel(V, TIn, _, _, _),
    (TInActual > TIn -> Delay is TInActual - TIn ; Delay is 0).

% PRINT ONE ENTRY IN THE ORDER YOU REQUESTED:
% IMO: TIn TInActual Tout ToutActual TUnload TLoad Delay
print_vessel_delay((V, TInActual, ToutActual)) :-
    vessel(V, TIn, Tout, TUnload, TLoad),
    vessel_delay((V, TInActual, ToutActual), Delay),
    format('~w: TIn=~w, TInActual=~w, Tout=~w, ToutActual=~w, TUnload=~w, TLoad=~w, Delay=~w~n',
        [V, TIn, TInActual, Tout, ToutActual, TUnload, TLoad, Delay]).

show_seq_with_delays([]) :-
    writeln('Sequence is empty; nothing to show.').

show_seq_with_delays(SeqTriplets) :-
    writeln('Per-vessel details:'),
    writeln('--------------------------------'),
    maplist(print_vessel_delay, SeqTriplets),
    writeln('--------------------------------'),
    sum_delays(SeqTriplets, TotalDelay),
    format('Total delay: ~w~n', [TotalDelay]).
