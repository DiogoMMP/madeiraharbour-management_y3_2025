:-dynamic shortest_delay/3.
:-dynamic vessel/5.

% Ensure data facts are loaded from the local data.pl file
:- ensure_loaded('data.pl').

% Main predicate with 24-hour constraint
sequence_temporization(LV,SeqTriplets):-
        sequence_temporization1(0,LV,SeqTriplets).


% Build sequence with 24-hour limit
sequence_temporization1(EndPrevSeq,[V|LV],[(V,TInUnload,TEndLoad)|SeqTriplets]):-
            vessel(V,TIn,_,TUnload,TLoad),
            ( (TIn > EndPrevSeq,!, TInUnload is TIn); TInUnload is EndPrevSeq+1),
            TEndLoad is TInUnload + TUnload + TLoad - 1,
            % Check if this operation exceeds 24 hours
            TEndLoad =< 24,
            sequence_temporization1(TEndLoad,LV,SeqTriplets).

% If current vessel exceeds 24h, stop adding more vessels (return empty list)
sequence_temporization1(EndPrevSeq,[V|LV],SeqTriplets):-
            vessel(V,TIn,_,TUnload,TLoad),
            ( (TIn > EndPrevSeq,!, TInUnload is TIn); TInUnload is EndPrevSeq+1),
            TEndLoad is TInUnload + TUnload + TLoad - 1,
            TEndLoad > 24,!,
            sequence_temporization1(EndPrevSeq,LV,SeqTriplets).



sequence_temporization1(_,[],[]).

% --- Lógica de Sequenciação Gulosa (Prioridade: Maior Tempo de Espera) ---

% Predicado principal para a sequenciação gulosa
sequence_greedy(SeqTriplets) :-
    % 1. Encontrar todos os navios com o seu TIn
    findall(TIn-V, vessel(V,TIn,_,_,_), TInList),
    % 2. Ordenar por TIn (keysort)
    keysort(TInList, SortedTInList),
    % 3. Extrair apenas os nomes dos navios (LV)
    maplist(arg(2), SortedTInList, LV),
    % 4. Iniciar a sequenciação gulosa
    (LV = [] -> SeqTriplets = [] ; sequence_greedy_aux(0, LV, SeqTriplets)).

% Predicado auxiliar recursivo
sequence_greedy_aux(_, [], []).
sequence_greedy_aux(EndPrevSeq, LV, [(Vessel, TInUnload, TEndLoad)|SeqTriplets]) :-
    
    % 1. Calcular o tempo de espera para cada navio não sequenciado
    findall(
        WaitTime - (Vessel, TInUnload, TEndLoad),
        (
            member(Vessel, LV),
            vessel(Vessel, TIn, _, TUnload, TLoad),
            ( (TIn > EndPrevSeq,!, TInUnload is TIn); TInUnload is EndPrevSeq+1),
            TEndLoad is TInUnload + TUnload + TLoad - 1,
            % Apenas considera navios que cabem no limite de 24h
            TEndLoad =< 24,
            % Tempo de espera: TInUnload - TIn. Se TInUnload <= TIn, WaitTime é 0.
            (TInUnload > TIn -> WaitTime is TInUnload - TIn ; WaitTime is 0)
        ),
        WaitList
    ),
    % 2. Escolher o navio com o maior tempo de espera (WaitTime)
    WaitList = [_- _|_], % Garante que a lista não está vazia
    
    keysort(WaitList, SortedWaitList),
    reverse(SortedWaitList, [WaitTime - (Vessel, TInUnload, TEndLoad)|_]),
    
    
    % 3. Remover o navio escolhido da lista de navios restantes
    select(Vessel, LV, LVRest),
    
    % 4. Continuar a sequenciação
    sequence_greedy_aux(TEndLoad, LVRest, SeqTriplets).

% Caso base: Nenhum navio cabe no limite de 24h
sequence_greedy_aux(_, _, []) :- !.

% Predicado para obter a sequência gulosa e o seu atraso
obtain_seq_greedy_delay(SeqTriplets, SShortestDelay) :-
    sequence_greedy(SeqTriplets),
    sum_delays(SeqTriplets, SShortestDelay),
    !.

% Calculate sum of delays for a given sequence
sum_delays([],0).
sum_delays([(V,TInUnload,_)|LV],S):-
    vessel(V,TIn,_,_,_),
    ( (TInUnload > TIn,!, SV is TInUnload - TIn); SV is 0),
    sum_delays(LV,SLV),
    S is SV+SLV.

% Main predicate for greedy algorithm
obtain_seq_shortest_delay(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay):-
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
    % --- ADDED: show per-vessel delays automatically ---
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate the solution (Greedy): '),write(T),nl,
    write('========================================'), nl.

% Main predicate for brute force algorithm
obtain_seq_shortest_delay_bruteforce(Dock, StaffList, CraneList, SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    (obtain_seq_shortest_delay_bruteforce1;true),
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
    write('Best Sequence (Brute Force): '),write(SeqBetterTriplets),nl,
    write('Shortest Delay (Brute Force): '),write(SShortestDelay),nl,
    % --- ADDED: show per-vessel delays automatically ---
    show_seq_with_delays(SeqBetterTriplets),
    write('Time to generate the shortest delay solution (Brute Force): '),write(T),nl,
    write('========================================'), nl.


obtain_seq_shortest_delay_bruteforce1:-
    asserta(shortest_delay(_,100000,0)),
    findall(V,vessel(V,_,_,_,_),LV),!,
    permutation(LV,SeqV),
    sequence_temporization(SeqV,SeqTriplets),
    sum_delays(SeqTriplets,S),
    length(SeqTriplets, L),
    compare_shortest_delay(SeqTriplets,S,L),
    fail.


compare_shortest_delay(SeqTriplets,S,L):-
    shortest_delay(_,SLower,LLower),
    ( (S < SLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ; (S =:= SLower, L > LLower) ->
        retract(shortest_delay(_,_,_)),
        asserta(shortest_delay(SeqTriplets,S,L))
    ;
        true
    ).

% Compute delay of a single vessel triplet
vessel_delay((V, TInUnload, _), Delay) :-
    vessel(V, TIn, _, _, _),
    (TInUnload > TIn -> Delay is TInUnload - TIn ; Delay is 0).

% Pretty print a single vessel’s timing + delay
print_vessel_delay((V, TInUnload, TEndLoad)) :-
    vessel(V, TIn, _, TUnload, TLoad),
    vessel_delay((V, TInUnload, TEndLoad), Delay),
    format('~w: TIn=~w, TInUnload=~w, TUnload=~w, TLoad=~w, TEndLoad=~w, Delay=~w~n',
        [V, TIn, TInUnload, TUnload, TLoad, TEndLoad, Delay]).

% Print full per-vessel breakdown + total delay
show_seq_with_delays(SeqTriplets) :-
    ( SeqTriplets = [] ->
        writeln('Sequence is empty; nothing to show.')
    ;
        writeln('Per-vessel details and delays:'),
        writeln('--------------------------------'),
        maplist(print_vessel_delay, SeqTriplets),
        writeln('--------------------------------'),
        sum_delays(SeqTriplets, TotalDelay),
        format('Total delay: ~w~n', [TotalDelay])
    ).
