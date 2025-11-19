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
    write('Greedy Sequence: '), write(SeqTriplets), nl,
    write('Greedy Delay: '), write(SShortestDelay), nl, !.

% Calculate sum of delays for a given sequence (NOVA LÓGICA)
% O atraso é o tempo que o navio atual (V) tem de esperar para além do seu tempo de chegada (TIn)
% devido à ocupação do cais pelo navio anterior.
sum_delays([],0).

sum_delays([(V,TInUnload,_)|LV],S):-
        vessel(V,TIn,_,_,_),
        % Se o tempo de início de descarregamento (TInUnload) for maior que o tempo de chegada (TIn),
        % significa que o navio teve de esperar. O atraso é a diferença.
        ( (TInUnload > TIn,!, SV is TInUnload - TIn); SV is 0),
        sum_delays(LV,SLV),
        S is SV+SLV.
obtain_seq_shortest_delay(SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    obtain_seq_greedy_delay(SeqBetterTriplets, SShortestDelay),
    get_time(Tf),
    T is Tf-Ti,
    write('Time to generate the solution (Greedy): '),write(T),nl.

obtain_seq_shortest_delay_bruteforce(SeqBetterTriplets, SShortestDelay):-
    get_time(Ti),
    (obtain_seq_shortest_delay_bruteforce1;true),
    retract(shortest_delay(SeqBetterTriplets, SShortestDelay, _)),
    write('Brute Force: '), nl,
    write('Best Sequence (Brute Force): '),write(SeqBetterTriplets),nl,
    write('Shortest Delay (Brute Force): '),write(SShortestDelay),nl,
    get_time(Tf),
    T is Tf-Ti,
    write('Time to generate the shortest delay solution (Brute Force): '),write(T),nl.


obtain_seq_shortest_delay_bruteforce1:-
    asserta(shortest_delay(_,100000,0)), % shortest_delay(Seq, Delay, Length)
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
