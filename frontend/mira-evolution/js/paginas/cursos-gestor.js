/** CURSOS (GESTOR) — GET /cursos: catálogo com busca e categorias (Figma: "Cursos - Gestor"). */
$(function () {
  var sessao = protegerPagina(['gestor']);
  if (!sessao) return;
  montarLayout(sessao, 'cursos');

  /* ---------------------------------------------------------------- estado */

  var filtros = { categoria: 'Todos', busca: '' };
  var db = null;

  /* ---------------------------------------------------------------- carga */

  buscarCatalogoCursos()
    .then(function (dados) {
      db = dados;
      $('#pills-categoria').html(['Todos'].concat(db.categories).map(function (c) {
        return '<button type="button" class="pill" data-categoria="' + esc(c) + '" aria-pressed="' + (c === 'Todos') + '">' + esc(c) + '</button>';
      }).join(''));
      desenhar();
    })
    .catch(mostrarErroDaPagina);

  /* ---------------------------------------------------------------- desenho */

  /** Cursos que passam pela busca e pela categoria escolhida. */
  function cursosFiltrados() {
    var q = normalize(filtros.busca);
    return db.items.filter(function (c) {
      return (filtros.categoria === 'Todos' || c.category === filtros.categoria) && (!q || normalize(c.title).indexOf(q) !== -1);
    });
  }

  /** Redesenha os cards e a tabela com o mesmo recorte. */
  function desenhar() {
    var lista = cursosFiltrados();
    desenharKpis(lista);
    desenharTabela(lista);
  }

  /**
   * Cards calculados sobre os cursos filtrados (mesmas regras do back-end).
   * Sem filtro, ou se a API não mandar completed/enrolledIds (ex.: dados locais), usa os kpis prontos.
   */
  function desenharKpis(lista) {
    var semFiltro = filtros.categoria === 'Todos' && !normalize(filtros.busca);
    var temDetalhe = db.items.every(function (c) { return 'completed' in c && 'enrolledIds' in c; });
    if (semFiltro || !temDetalhe) {
      $('#kpis').html(db.kpis.map(kpiLeft).join(''));
      return;
    }

    var ativos = 0, matriculas = 0, concluidos = 0, pessoas = {};
    lista.forEach(function (c) {
      if (c.status === 'Ativo') ativos++;
      matriculas += c.enrolled;
      concluidos += c.completed;
      c.enrolledIds.forEach(function (id) { pessoas[id] = true; });
    });
    var taxa = matriculas ? Math.round(100 * concluidos / matriculas) : 0;
    var numero = function (n) { return n.toLocaleString('pt-BR'); };

    $('#kpis').html([
      { label: 'Total de Cursos', value: numero(ativos), note: 'ativos no filtro' },
      { label: 'Colaboradores Inscritos', value: numero(Object.keys(pessoas).length), note: 'da sua equipe, no filtro' },
      { label: 'Cursos Concluídos', value: numero(concluidos), note: 'pela sua equipe, no filtro' },
      { label: 'Taxa Média de Conclusão', value: taxa + '%', note: 'das matrículas no filtro' }
    ].map(kpiLeft).join(''));
  }

  function desenharTabela(lista) {
    if (!lista.length) {
      $('#tabela-cursos').html(emptyState({ title: 'Nenhum curso encontrado', text: 'Altere a busca ou a categoria.', iconName: 'book-open' }));
      return;
    }
    $('#tabela-cursos').html('<div class="table-wrap"><table class="table responsive-table">' +
      '<caption class="sr-only">Catálogo de cursos — ' + lista.length + ' resultado(s)</caption>' +
      '<thead><tr><th scope="col">Curso</th><th scope="col">Categoria</th><th scope="col">Inscritos</th><th scope="col">Progresso médio</th><th scope="col">Status</th></tr></thead><tbody>' +
      lista.map(function (c) {
        return '<tr><td data-label="Curso" class="cell-strong">' + esc(c.title) + '</td>' +
          '<td data-label="Categoria">' + categoryBadge(c.category) + '</td>' +
          '<td data-label="Inscritos">' + c.enrolled + '</td>' +
          '<td data-label="Progresso médio">' + progressInline(c.avgProgress, { max: 120, label: c.title + ': ' + c.avgProgress + '%' }) + '</td>' +
          '<td data-label="Status">' + statusBadge(c.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>');
  }

  /* ---------------------------------------------------------------- interações */

  $('#busca').on('input', debounce(function () {
    filtros.busca = $('#busca').val();
    desenhar();
  }, 250));

  $('#pills-categoria').on('click', '.pill', function () {
    $('#pills-categoria .pill').attr('aria-pressed', 'false');
    $(this).attr('aria-pressed', 'true');
    filtros.categoria = $(this).data('categoria');
    desenhar();
  });
});
