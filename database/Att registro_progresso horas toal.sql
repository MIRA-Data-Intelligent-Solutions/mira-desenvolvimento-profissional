use sistema_cursos;

insert into Registro_Progresso
(nome_tabela, id_registro, tipo, valor, data_registro)

with recursive datas as (

    select
        0 as numero_dia,
        date_sub(current_date, interval 119 day) as dia

    union all

    select
        numero_dia + 1,
        date_add(dia, interval 1 day)

    from datas

    where numero_dia < 119
),

horas_usuarios as (

    select
        u.id_usuario,

        round(
            ifnull(
                sum(
                    c.carga_horaria *
                    (cu.percentual_atual / 100)
                ),
                0
            ),
            2
        ) as horas_atuais

    from Usuario u

    left join Curso_Usuario cu
        on cu.id_usuario = u.id_usuario

    left join Curso c
        on c.id_curso = cu.id_curso

    where u.papel_acesso = 'COLABORADOR'

    group by u.id_usuario
)

select
    'Usuario',
    h.id_usuario,
    'HORAS_DESENVOLVIMENTO',

    round(
        h.horas_atuais *
        (d.numero_dia / 119),
        2
    ),

    timestamp(d.dia, '10:00:00')

from horas_usuarios h

cross join datas d

where not exists (

    select 1

    from Registro_Progresso rp

    where rp.nome_tabela = 'Usuario'

    and rp.id_registro = h.id_usuario

    and rp.tipo = 'HORAS_DESENVOLVIMENTO'

    and date(rp.data_registro) = d.dia
    
);

SELECT * FROM Registro_Progresso
where  tipo = 'HORAS_TOTAL' and id_registro = 15;

select * from Curso_Usuario;
select * from Curso_Usuario cc
join Curso c
on c.id_curso = cc.id_curso
where cc.id_usuario = 15;